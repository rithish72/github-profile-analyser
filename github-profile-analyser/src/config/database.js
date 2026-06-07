const mysql = require("mysql2/promise");
const logger = require("../utils/logger");

let pool = null;

const getPool = () => {
	if (!pool) {
		pool = mysql.createPool({
			host: process.env.DB_HOST || "localhost",
			port: parseInt(process.env.DB_PORT) || 3306,
			user: process.env.DB_USER || "root",
			password: process.env.DB_PASSWORD || "",
			database: process.env.DB_NAME || "github_analyser",
			waitForConnections: true,
			connectionLimit: 10,
			queueLimit: 0,
			enableKeepAlive: true,
			keepAliveInitialDelay: 0,
			timezone: "+00:00",
			charset: "utf8mb4",
		});

		logger.info("MySQL connection pool created");
	}
	return pool;
};

const testConnection = async () => {
	try {
		const connection = await getPool().getConnection();
		await connection.ping();
		connection.release();
		logger.info("✅ MySQL database connected successfully");
		return true;
	} catch (error) {
		logger.error("❌ MySQL connection failed:", error.message);
		throw error;
	}
};

const query = async (sql, params = []) => {
	try {
		logger.debug(`Executing query with ${params.length} parameters`);
		const [rows] = await getPool().execute(sql, params);
		return rows;
	} catch (error) {
		logger.error(`Query error: ${error.message}`);
		logger.error(`SQL: ${sql}`);
		logger.error(`Params: ${JSON.stringify(params)}`);
		logger.error(`Param count: ${params.length}`);
		throw error;
	}
};

const queryOne = async (sql, params = []) => {
	const rows = await query(sql, params);
	return rows.length > 0 ? rows[0] : null;
};

const transaction = async (callback) => {
	const connection = await getPool().getConnection();
	await connection.beginTransaction();
	try {
		const result = await callback(connection);
		await connection.commit();
		return result;
	} catch (error) {
		await connection.rollback();
		throw error;
	} finally {
		connection.release();
	}
};

module.exports = { getPool, testConnection, query, queryOne, transaction };
