# Legacy bulk .env uploads can overwrite the live OAuth, Sheets, and session configuration.
# See CLOUD_OPERATIONS.md for reviewed per-key, no-traffic configuration updates.
throw "Bulk .env deployment is disabled. Read CLOUD_OPERATIONS.md; preserve Secret Manager bindings and stage a no-traffic candidate for intentional changes."
