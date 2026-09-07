// status/status_type is a small, fixed vocabulary (11 rows, never added to at runtime —
// same reasoning as utils/icons.js's POLICY_TYPE_ICONS). Rather than hardcode magic
// numbers like `status_id = 1` inside the Task 8 purchase transaction, resolve
// (status_type, status_name) -> id once and cache it for the life of the process.
const pool = require('../config/db');

let cache = null;

async function loadStatusIds() {
    const [rows] = await pool.query(
        `SELECT st.name AS type_name, s.name AS status_name, s.id
         FROM status s
         JOIN status_type st ON st.id = s.status_type_id`
    );

    const map = new Map();
    for (const row of rows) {
        map.set(`${row.type_name}:${row.status_name}`, row.id);
    }
    return map;
}

// getStatusId('purchase', 'active') -> 1, etc. Throws on an unknown pair rather than
// returning undefined and letting a bad status_id reach the database silently.
async function getStatusId(typeName, statusName) {
    if (!cache) {
        cache = await loadStatusIds();
    }

    const key = `${typeName}:${statusName}`;
    const id = cache.get(key);
    if (id === undefined) {
        throw new Error(`Unknown status "${statusName}" for status_type "${typeName}"`);
    }
    return id;
}

module.exports = { getStatusId };
