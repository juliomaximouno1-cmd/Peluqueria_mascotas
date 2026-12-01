import { pool } from "../db.js";

export const createUser = async ({
  identification,
  first_name,
  last_name,
  email,
  password,
  role_id = 2,
}) => {
  const query = `
    INSERT INTO "users" (
      "identification",
      "first_name",
      "last_name",
      "email",
      "password",
      "role_id"
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING "user_id", "identification", "first_name", "last_name", "email", "role_id", "status", "created_at", "updated_at"
  `;

  const values = [
    identification.trim(),
    first_name.trim(),
    last_name.trim(),
    email.trim().toLowerCase(),
    password,
    role_id,
  ];

  const { rows } = await pool.query(query, values);
  return rows[0];
};

export const findUserByEmail = async (email) => {
  const query = `
    SELECT "user_id", "identification", "first_name", "last_name", "email", "password", "role_id", "status", "created_at", "updated_at"
    FROM "users"
    WHERE LOWER("email") = LOWER($1)
    LIMIT 1
  `;

  const { rows } = await pool.query(query, [email.trim()]);
  return rows[0];
};

export const findUserById = async (userId) => {
  const query = `
    SELECT "user_id", "identification", "first_name", "last_name", "email", "role_id", "status", "created_at", "updated_at"
    FROM "users"
    WHERE "user_id" = $1
    LIMIT 1
  `;

  const { rows } = await pool.query(query, [userId]);
  return rows[0];
};

export const getAllUsers = async () => {
  const query = `
    SELECT "user_id", "identification", "first_name", "last_name", "email", "role_id", "status", "created_at", "updated_at"
    FROM "users"
    ORDER BY "user_id" ASC
  `;

  const { rows } = await pool.query(query);
  return rows;
};

export const updateUserById = async (userId, fields) => {
  const allowedFields = [
    "identification",
    "first_name",
    "last_name",
    "email",
    "password",
    "role_id",
    "status",
  ];

  const entries = Object.entries(fields)
    .filter(
      ([key, value]) =>
        allowedFields.includes(key) && value !== undefined && value !== ""
    )
    .map(([key, value]) => {
      if (typeof value !== "string") return [key, value];
      if (key === "email") return [key, value.trim().toLowerCase()];
      if (key === "status") {
        const normalized = value.trim().toLowerCase();
        if (normalized === "active") return [key, "Active"];
        if (normalized === "inactive") return [key, "Inactive"];
        return null;
      }
      if (key === "password") return [key, value];
      return [key, value.trim()];
    })
    .filter(Boolean);

  if (entries.length === 0) return null;

  const setClause = entries
    .map(([key], index) => `"${key}" = $${index + 1}`)
    .join(", ");

  const values = entries.map(([, value]) => value);
  values.push(userId);

  const query = `
    UPDATE "users"
    SET ${setClause}, "updated_at" = NOW()
    WHERE "user_id" = $${values.length}
    RETURNING "user_id", "identification", "first_name", "last_name", "email", "role_id", "status", "created_at", "updated_at"
  `;

  const { rows } = await pool.query(query, values);
  return rows[0];
};

export const deleteUserById = async (userId) => {
  const query = `
    DELETE FROM "users"
    WHERE "user_id" = $1
    RETURNING "user_id"
  `;

  const { rows } = await pool.query(query, [userId]);
  return rows[0];
};