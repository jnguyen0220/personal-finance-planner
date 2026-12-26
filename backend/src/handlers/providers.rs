use axum::extract::{Path, State};
use axum::Json;
use uuid::Uuid;
use serde::Deserialize;

use crate::error::{AppError, AppResult};
use crate::handlers::delete_by_id;
use crate::models::{Provider, ProviderInput};
use crate::state::AppState;

const COLUMNS: &str =
    "id, property_id, kind, name, phone, homepage, updated_at, created_at";

#[derive(Deserialize)]
pub struct ProviderFetchInput {
    pub homepage: String,
}

#[derive(serde::Serialize)]
pub struct ProviderFetchResult {
    pub name: Option<String>,
    pub phone: Option<String>,
    pub kind: Option<String>,
    pub homepage: String,
    pub updated_at: String,
}

pub async fn list_for_property(
    State(st): State<AppState>,
    Path(property_id): Path<String>,
) -> AppResult<Json<Vec<Provider>>> {
    let rows = crate::db::fetch_all(
        &st.pool,
        sqlx::query_as::<_, Provider>(&format!(
            "SELECT {COLUMNS} FROM providers WHERE property_id = ? ORDER BY kind, name"
        ))
        .bind(&property_id),
    )
    .await?;
    Ok(Json(rows))
}

pub async fn create(
    State(st): State<AppState>,
    Path(property_id): Path<String>,
    Json(input): Json<ProviderInput>,
) -> AppResult<Json<Provider>> {
    if input.name.trim().is_empty() {
        return Err(AppError::BadRequest("name is required".into()));
    }
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let row = crate::db::fetch_one(
        &st.pool,
        sqlx::query_as::<_, Provider>(&format!(
            "INSERT INTO providers (id, property_id, kind, name, phone, homepage, updated_at, created_at) \
             VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING {COLUMNS}"
        ))
        .bind(&id)
        .bind(&property_id)
        .bind(&input.kind)
        .bind(input.name.trim())
        .bind(&input.phone)
        .bind(&input.homepage)
        .bind(&now)
        .bind(&now),
    )
    .await?;
    Ok(Json(row))
}

pub async fn update(
    State(st): State<AppState>,
    Path(id): Path<String>,
    Json(input): Json<ProviderInput>,
) -> AppResult<Json<Provider>> {
    if input.name.trim().is_empty() {
        return Err(AppError::BadRequest("name is required".into()));
    }
    let row = crate::db::fetch_optional(
        &st.pool,
        sqlx::query_as::<_, Provider>(&format!(
            "UPDATE providers SET kind = ?, name = ?, phone = ?, homepage = ?, updated_at = ? WHERE id = ? \
             RETURNING {COLUMNS}"
        ))
        .bind(&input.kind)
        .bind(input.name.trim())
        .bind(&input.phone)
        .bind(&input.homepage)
        .bind(chrono::Utc::now().to_rfc3339())
        .bind(&id),
    )
    .await?
    .ok_or(AppError::NotFound)?;
    Ok(Json(row))
}

pub async fn delete(
    State(st): State<AppState>,
    Path(id): Path<String>,
) -> AppResult<axum::http::StatusCode> {
    delete_by_id(&st, "providers", &id).await
}

pub async fn fetch_metadata(
    Json(input): Json<ProviderFetchInput>,
) -> AppResult<Json<ProviderFetchResult>> {
    let homepage = normalize_homepage(&input.homepage)?;
    let response = crate::http::send(
        crate::http::get(&homepage).header(
            reqwest::header::USER_AGENT,
            "PersonalFinancePlanner/1.0 (+utility-provider lookup)",
        ),
    )
    .await
    .map_err(|e| AppError::BadRequest(format!("Could not fetch homepage: {e}")))?;

    if !response.status().is_success() {
        return Err(AppError::BadRequest(format!(
            "Homepage returned HTTP {}",
            response.status()
        )));
    }

    let html = response
        .text()
        .await
        .map_err(|e| AppError::BadRequest(format!("Could not read homepage: {e}")))?;
    let text = format!("{html}\n{}", strip_tags(&html));
    let name = extract_name(&html).or_else(|| extract_name_from_host(&homepage));
    let phone = extract_phone(&html).or_else(|| extract_phone(&text));
    let kind = infer_kind(&homepage, &html);

    Ok(Json(ProviderFetchResult {
        name,
        phone,
        kind,
        homepage,
        updated_at: chrono::Utc::now().to_rfc3339(),
    }))
}

fn normalize_homepage(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::BadRequest("Homepage is required".into()));
    }
    let with_scheme = if trimmed.contains("://") {
        trimmed.to_string()
    } else {
        format!("https://{trimmed}")
    };
    let url = reqwest::Url::parse(&with_scheme)
        .map_err(|_| AppError::BadRequest("Enter a valid homepage URL".into()))?;
    if url.scheme() != "https" && url.scheme() != "http" {
        return Err(AppError::BadRequest(
            "Homepage must use HTTP or HTTPS".into(),
        ));
    }
    let host = url.host_str().unwrap_or("");
    if host == "localhost" || host.ends_with(".localhost") {
        return Err(AppError::BadRequest("Homepage must be a public website".into()));
    }
    if let Ok(ip) = host.parse::<std::net::IpAddr>() {
        if ip.is_loopback() || ip.is_unspecified() {
            return Err(AppError::BadRequest("Homepage must be a public website".into()));
        }
    }
    Ok(url.to_string())
}

fn extract_name(html: &str) -> Option<String> {
    for key in ["og:site_name", "twitter:title"] {
        if let Some(value) = meta_content(html, key) {
            let clean = clean_text(&value);
            if !clean.is_empty() {
                return Some(clean);
            }
        }
    }
    let lower = html.to_ascii_lowercase();
    let start = lower.find("<title")?;
    let opening_end = lower[start..].find('>')? + start + 1;
    let closing = lower[opening_end..].find("</title>")? + opening_end;
    let title = clean_text(&html[opening_end..closing]);
    title.split(['-', '|', '\u{2013}', '\u{2014}'])
        .next()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(ToOwned::to_owned)
}

fn extract_name_from_host(homepage: &str) -> Option<String> {
    let host = reqwest::Url::parse(homepage).ok()?.host_str()?.to_string();
    let name = host
        .split('.')
        .find(|part| !matches!(*part, "www" | "com" | "net" | "org" | "io"))?;
    let name = name.replace(['-', '_'], " ");
    let mut chars = name.chars();
    chars.next().map(|first| {
        format!("{}{}", first.to_uppercase(), chars.as_str())
    })
}

fn meta_content(html: &str, key: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let needle = format!("property=\"{key}\"");
    let mut pos = lower.find(&needle);
    if pos.is_none() {
        pos = lower.find(&format!("name=\"{key}\""));
    }
    let start = pos?;
    let tag_end = lower[start..].find('>')? + start;
    let tag = &html[start..tag_end];
    for attr in ["content"] {
        let lower_tag = tag.to_ascii_lowercase();
        if let Some(attr_pos) = lower_tag.find(&format!("{attr}=\"")) {
            let value_start = attr_pos + attr.len() + 2;
            let value_end = tag[value_start..].find('"')? + value_start;
            return Some(tag[value_start..value_end].to_string());
        }
    }
    None
}

fn extract_phone(html: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let tel_pos = lower.find("tel:");
    let start = tel_pos?;
    let tail = &html[start + 4..];
    let digits: String = tail
        .chars()
        .take_while(|ch| ch.is_ascii_digit() || matches!(ch, '+' | '-' | ' ' | '(' | ')'))
        .filter(char::is_ascii_digit)
        .collect();
    if digits.len() == 10 {
        Some(format!("{}{}{}", &digits[..3], &digits[3..6], &digits[6..]))
    } else if digits.len() == 11 && digits.starts_with('1') {
        Some(digits)
    } else {
        None
    }
}

fn infer_kind(homepage: &str, html: &str) -> Option<String> {
    let lower_html = html.to_ascii_lowercase();
    let visible = strip_tags(&lower_html);
    let host = reqwest::Url::parse(homepage)
        .ok()
        .and_then(|url| url.host_str().map(ToOwned::to_owned))
        .unwrap_or_default();
    let title = extract_name(html).unwrap_or_default().to_ascii_lowercase();

    let mut scores = [
        ("electricity", 0_i32),
        ("water", 0),
        ("gas", 0),
        ("trash", 0),
        ("internet", 0),
    ];

    let terms = [
        ("electricity", 0, &["electric", "power", "energy"][..]),
        ("water", 0, &["water utility", "water service", "sewer", "municipal water"][..]),
        ("gas", 0, &["natural gas", "gas service", "gas utility"][..]),
        ("trash", 0, &["trash", "garbage", "waste management", "recycling"][..]),
        ("internet", 0, &["broadband", "fiber internet", "internet service", "high speed internet"][..]),
    ];

    for (kind, _, phrases) in terms {
        let score = &mut scores.iter_mut().find(|(name, _)| *name == kind).unwrap().1;

        if host.contains(kind) || host.contains(match kind {
            "electricity" => "electric",
            "trash" => "waste",
            "internet" => "broadband",
            _ => kind,
        }) {
            *score += 8;
        }
        if title.contains(phrases[0]) {
            *score += 5;
        }
        for phrase in phrases {
            if title.contains(phrase) {
                *score += 4;
            }
            if lower_html.contains(&format!(">{phrase}<"))
                || lower_html.contains(&format!(" {phrase} "))
            {
                *score += 3;
            }
            let count = visible.matches(phrase).count();
            *score += (count as i32).min(4);
        }
    }

    scores.sort_by(|a, b| b.1.cmp(&a.1));
    let (kind, score) = scores[0];
    let runner_up = scores[1].1;
    if score >= 6 && score > runner_up {
        Some(kind.to_string())
    } else {
        Some("other".to_string())
    }
}

fn strip_tags(html: &str) -> String {
    let mut out = String::new();
    let mut inside = false;
    for ch in html.chars() {
        match ch {
            '<' => inside = true,
            '>' => {
                inside = false;
                out.push(' ');
            }
            _ if !inside => out.push(ch),
            _ => {}
        }
    }
    clean_text(&out)
}

#[cfg(test)]
mod utility_kind_tests {
    use super::infer_kind;

    #[test]
    fn detects_internet_from_domain_and_homepage_text() {
        let kind = infer_kind(
            "https://www.fastfiber.com/",
            "<title>Fast Fiber Internet</title><body>High speed internet and broadband</body>",
        );
        assert_eq!(kind.as_deref(), Some("internet"));
    }

    #[test]
    fn detects_water_without_confusing_general_water_links() {
        let kind = infer_kind(
            "https://citywater.example/",
            "<title>City Water Utility</title><body>Water service and sewer</body>",
        );
        assert_eq!(kind.as_deref(), Some("water"));
    }

    #[test]
    fn returns_other_without_a_clear_utility_signal() {
        let kind = infer_kind(
            "https://example.com/",
            "<title>Welcome</title><body>Property management services</body>",
        );
        assert_eq!(kind.as_deref(), Some("other"));
    }
}

fn clean_text(value: &str) -> String {
    value
        .replace("&amp;", "&")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}
