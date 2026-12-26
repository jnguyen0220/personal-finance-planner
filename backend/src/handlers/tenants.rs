use axum::extract::{Path, State};
use axum::Json;
use std::collections::HashMap;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::handlers::{delete_attachment, delete_by_id, ensure_found};
use crate::models::{Lease, Tenant, TenantInput, TenantWithLeases};
use crate::state::AppState;

const COLUMNS: &str =
    "id, property_id, first_name, last_name, email, phone, is_current, notes, driver_license_id, created_at";

pub async fn list(
    State(st): State<AppState>,
    Path(property_id): Path<String>,
) -> AppResult<Json<Vec<TenantWithLeases>>> {
    let tenants = crate::db::fetch_all(
        &st.pool,
        sqlx::query_as::<_, Tenant>(&format!(
            "SELECT {COLUMNS} FROM tenants WHERE property_id = ? ORDER BY is_current DESC, last_name, first_name"
        ))
        .bind(&property_id),
    )
    .await?;

    let leases = crate::db::fetch_all(
        &st.pool,
        sqlx::query_as::<_, Lease>(
            "SELECT l.id, l.tenant_id, l.monthly_rent, l.start_date, l.end_date, l.rent_due_day, l.late_fee, l.notes, l.created_at \
             FROM leases l JOIN tenants t ON t.id = l.tenant_id \
             WHERE t.property_id = ? ORDER BY l.start_date DESC, l.created_at DESC",
        )
        .bind(&property_id),
    )
    .await?;

    let mut by_tenant: HashMap<String, Vec<Lease>> = HashMap::new();
    for l in leases {
        by_tenant.entry(l.tenant_id.clone()).or_default().push(l);
    }

    let rows = tenants
        .into_iter()
        .map(|t| {
            let leases = by_tenant.remove(&t.id).unwrap_or_default();
            TenantWithLeases::new(t, leases)
        })
        .collect();
    Ok(Json(rows))
}

async fn get_one(st: &AppState, id: &str) -> AppResult<TenantWithLeases> {
    let tenant = crate::db::fetch_optional(
        &st.pool,
        sqlx::query_as::<_, Tenant>(&format!("SELECT {COLUMNS} FROM tenants WHERE id = ?"))
            .bind(id),
    )
    .await?
    .ok_or(AppError::NotFound)?;

    let leases = crate::db::fetch_all(
        &st.pool,
        sqlx::query_as::<_, Lease>(
            "SELECT id, tenant_id, monthly_rent, start_date, end_date, rent_due_day, late_fee, notes, created_at \
             FROM leases WHERE tenant_id = ? ORDER BY start_date DESC, created_at DESC",
        )
        .bind(id),
    )
    .await?;

    Ok(TenantWithLeases::new(tenant, leases))
}

pub async fn create(
    State(st): State<AppState>,
    Path(property_id): Path<String>,
    Json(input): Json<TenantInput>,
) -> AppResult<Json<TenantWithLeases>> {
    if input.first_name.trim().is_empty() {
        return Err(AppError::BadRequest("first name is required".into()));
    }
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let mut tx = st.pool.begin().await?;
    crate::db::execute(
        &mut *tx,
        sqlx::query(
            "INSERT INTO tenants (id, property_id, first_name, last_name, email, phone, is_current, notes, driver_license_id, created_at) \
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(&id)
        .bind(&property_id)
        .bind(input.first_name.trim())
        .bind(input.last_name.trim())
        .bind(&input.email)
        .bind(&input.phone)
        .bind(input.is_current)
        .bind(&input.notes)
        .bind(&input.driver_license_id)
        .bind(&now),
    )
    .await?;
    if input.is_current {
        clear_other_current(&mut tx, &property_id, &id).await?;
    }
    tx.commit().await?;
    Ok(Json(get_one(&st, &id).await?))
}

pub async fn update(
    State(st): State<AppState>,
    Path(id): Path<String>,
    Json(input): Json<TenantInput>,
) -> AppResult<Json<TenantWithLeases>> {
    let old_license = crate::db::scalar_optional(
        &st.pool,
        sqlx::query_scalar::<_, Option<String>>(
            "SELECT driver_license_id FROM tenants WHERE id = ?",
        )
        .bind(&id),
    )
    .await?
    .flatten();
    let property_id = crate::db::scalar_optional(
        &st.pool,
        sqlx::query_scalar::<_, String>("SELECT property_id FROM tenants WHERE id = ?").bind(&id),
    )
    .await?
    .ok_or(AppError::NotFound)?;
    let today = crate::dates::today().format("%Y-%m-%d").to_string();
    let mut tx = st.pool.begin().await?;
    let affected = crate::db::execute(
        &mut *tx,
        sqlx::query(
            "UPDATE tenants SET first_name = ?, last_name = ?, email = ?, phone = ?, is_current = ?, notes = ?, driver_license_id = ? WHERE id = ?",
        )
        .bind(input.first_name.trim())
        .bind(input.last_name.trim())
        .bind(&input.email)
        .bind(&input.phone)
        .bind(input.is_current)
        .bind(&input.notes)
        .bind(&input.driver_license_id)
        .bind(&id),
    )
    .await?
    .rows_affected();
    ensure_found(affected)?;
    if input.is_current {
        clear_other_current(&mut tx, &property_id, &id).await?;
    } else {
        crate::db::execute(
            &mut *tx,
            sqlx::query(
                "UPDATE leases SET end_date = ? WHERE tenant_id = ? AND (end_date IS NULL OR end_date > ?)",
            )
            .bind(&today)
            .bind(&id)
            .bind(&today),
        )
        .await?;
    }
    tx.commit().await?;
    // Drop the previous document once it's no longer referenced.
    if let Some(old) = old_license {
        if input.driver_license_id.as_deref() != Some(old.as_str()) {
            delete_attachment(&st, &old).await?;
        }
    }
    let row = get_one(&st, &id).await?;
    Ok(Json(row))
}

/// Ends any open lease before clearing the previous current tenant.
async fn clear_other_current(
    tx: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    property_id: &str,
    keep_id: &str,
) -> AppResult<()> {
    let today = crate::dates::today().format("%Y-%m-%d").to_string();
    crate::db::execute(
        &mut **tx,
        sqlx::query(
            "UPDATE leases SET end_date = ? \
             WHERE tenant_id IN (SELECT id FROM tenants WHERE property_id = ? AND is_current = 1 AND id != ?) \
               AND (end_date IS NULL OR end_date > ?)",
        )
        .bind(&today)
        .bind(property_id)
        .bind(keep_id)
        .bind(&today),
    )
    .await?;
    crate::db::execute(
        &mut **tx,
        sqlx::query("UPDATE tenants SET is_current = 0 WHERE property_id = ? AND id != ?")
            .bind(property_id)
            .bind(keep_id),
    )
    .await?;
    Ok(())
}

pub async fn delete(
    State(st): State<AppState>,
    Path(id): Path<String>,
) -> AppResult<axum::http::StatusCode> {
    let license_id = crate::db::scalar_optional(
        &st.pool,
        sqlx::query_scalar::<_, Option<String>>(
            "SELECT driver_license_id FROM tenants WHERE id = ?",
        )
        .bind(&id),
    )
    .await?
    .flatten();
    let status = delete_by_id(&st, "tenants", &id).await?;
    if let Some(lid) = license_id {
        delete_attachment(&st, &lid).await?;
    }
    Ok(status)
}
