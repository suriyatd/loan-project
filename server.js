import Fastify from 'fastify';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import fastifyStatic from '@fastify/static';
import { registerPlaygroundRoutes } from './server/playgrounds-routes.js';

dotenv.config();

const __filename = fileURLToPath(
    import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 8990;

async function buildServer() {
    const fastify = Fastify({ logger: true });

    // Static files
    fastify.register(fastifyStatic, {
        root: path.join(__dirname, 'public'),
        prefix: '/',
    });

    // Serve compiled contract artifacts under /artifact/* so the frontend
    // can fetch `/artifact/PlaygroundToken.json` directly. This is a
    // lightweight file-serving fallback (complements the explicit route in
    // `server/playgrounds-routes.js`).
    fastify.register(fastifyStatic, {
        root: path.join(__dirname, 'artifacts'),
        prefix: '/artifact/',
        // don't decorate reply to avoid clashing with other plugins
        decorateReply: false,
    });

    // Database
    const host = process.env.DB_HOST || 'localhost';
    const user = process.env.DB_USER || 'root';
    const password = process.env.DB_PASS || '@Ragul04';
    const dbName = process.env.DB_NAME || 'loan_management';

    // Create initial connection without database
    const initialConn = await mysql.createConnection({
        host,
        user,
        password
    });

    // Create database if it doesn't exist
    await initialConn.query(`CREATE DATABASE IF NOT EXISTS ${dbName}`);
    await initialConn.end();

    // Connect to the database
    const db = await mysql.createConnection({
        host,
        user,
        password,
        database: dbName
    });

    // Create users table
    await db.query(`CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE,
        password VARCHAR(255),
        firstname VARCHAR(50),
        lastname VARCHAR(50),
        email VARCHAR(100) UNIQUE
    )`);

    // Test the database connection
    try {
        await db.query('SELECT 1');
        console.log('Database connection successful');
    } catch (err) {
        console.error('Database connection failed:', err);
        process.exit(1);
    }

    const JWT_SECRET = process.env.JWT_SECRET || 'supersecret';

    fastify.post('/signup', async(req, reply) => {
        const { username, password, firstname, lastname, email } = req.body;

        // Validate required fields
        if (!username || !password || !firstname || !lastname || !email) {
            return reply.status(400).send({ message: 'All fields are required' });
        }

        try {
            // Check if username already exists
            const [existingUser] = await db.query('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
            if (existingUser.length > 0) {
                return reply.status(400).send({ message: 'Username or email already exists' });
            }

            const hash = await bcrypt.hash(password, 10);
            await db.query(
                'INSERT INTO users (username, password, firstname, lastname, email) VALUES (?, ?, ?, ?, ?)', [username, hash, firstname, lastname, email]
            );
            reply.send({ message: 'Sign up successful' });
        } catch (err) {
            console.error('Signup error:', err);
            reply.status(500).send({ message: 'Server error during signup' });
        }
    });

    fastify.post('/login', async(req, reply) => {
        const { username, email, password } = req.body;

        // Validate required fields
        if (!username || !email || !password) {
            return reply.status(400).send({ message: 'Username, email and password are required' });
        }

        try {
            const [rows] = await db.query('SELECT * FROM users WHERE username = ? AND email = ?', [username, email]);
            if (rows.length === 0) {
                return reply.status(400).send({ message: 'User not found or email does not match' });
            }

            const user = rows[0];
            const match = await bcrypt.compare(password, user.password);
            if (!match) {
                return reply.status(400).send({ message: 'Invalid password' });
            }

            const token = jwt.sign({
                id: user.id,
                username: user.username,
                email: user.email,
                firstname: user.firstname,
                lastname: user.lastname
            }, JWT_SECRET, { expiresIn: '1h' });

            reply.send({
                message: 'Login successful',
                token,
                user: {
                    username: user.username,
                    email: user.email,
                    firstname: user.firstname,
                    lastname: user.lastname
                }
            });
        } catch (err) {
            console.error('Login error:', err);
            reply.status(500).send({ message: 'Server error during login' });
        }
    });


    // database for loan
    const conn = await mysql.createConnection({ host, user, password });
    await conn.query(
        `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.end();

    const pool = mysql.createPool({
        host,
        user,
        password,
        database: dbName,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 10,
    });

    await pool.query(`CREATE TABLE IF NOT EXISTS loans (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    mobile VARCHAR(50) NOT NULL,
    email VARCHAR(200) NOT NULL,
    scheme VARCHAR(100) NOT NULL,
    max_amount DECIMAL(12,2) DEFAULT 0,
    requested_amount DECIMAL(12,2) DEFAULT 0,
    interest_percent DECIMAL(5,2) DEFAULT 0,
    interest_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) DEFAULT 0,
    monthly_emi DECIMAL(12,2) DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

    // Initialize Playgrounds feature
    try {
        await registerPlaygroundRoutes(fastify, pool);
        console.log('✓ Playgrounds routes registered');
    } catch (err) {
        console.error('Playgrounds initialization error:', err);
        // Continue without playgrounds if initialization fails
    }

    // Routes
    fastify.get('/home', async(req, reply) => reply.sendFile('home.html'));
    fastify.get('/loan', async(req, reply) => reply.sendFile('loan.html'));
    fastify.get('/history', async(req, reply) => reply.sendFile('history.html'));

    fastify.post('/avail-loan', async(req, reply) => {
        try {
            const { scheme, maxAmount, requestedAmount, interestPercent } = req.body;
            if (!scheme || requestedAmount == null || interestPercent == null) {
                return reply.status(400).send({
                    error: 'Missing fields: scheme, requestedAmount, interestPercent required',
                });
            }
            const reqAmt = Number(requestedAmount);
            const rate = Number(interestPercent);
            if (Number.isNaN(reqAmt) || Number.isNaN(rate)) {
                return reply
                    .status(400)
                    .send({ error: 'requestedAmount and interestPercent must be numbers' });
            }
            const interestAmount = +(reqAmt * rate / 100).toFixed(2);
            const total = +(reqAmt + interestAmount).toFixed(2);
            const monthly = Math.round(total / 12);
            reply.send({ scheme, maxAmount, requestedAmount: reqAmt, interestPercent: rate, interestAmount, total, monthly });
        } catch (err) {
            fastify.log.error(err);
            return reply.status(500).send({ error: 'Server error' });
        }
    });

    fastify.post('/take-loan', async(req, reply) => {
        try {
            const { name, mobile, email, scheme, maxAmount, requestedAmount, interestPercent } = req.body;
            if (!name || !mobile || !email || !scheme || requestedAmount == null) {
                return reply.status(400).send({
                    error: 'Missing fields: name, mobile, email, scheme, requestedAmount required',
                });
            }

            const reqAmt = Number(requestedAmount);
            const rate = Number(interestPercent || 0);
            if (Number.isNaN(reqAmt) || Number.isNaN(rate)) {
                return reply.status(400).send({ error: 'requestedAmount and interestPercent must be numbers' });
            }

            const interestAmount = +(reqAmt * rate / 100).toFixed(2);
            const total = +(reqAmt + interestAmount).toFixed(2);
            const monthly = Math.round(total / 12);

            const sql = `INSERT INTO loans 
        (name,mobile,email,scheme,max_amount,requested_amount,interest_percent,interest_amount,total_amount,monthly_emi,created_at) 
        VALUES (?,?,?,?,?,?,?,?,?,? ,NOW())`;
            const params = [name, mobile, email, scheme, maxAmount || 0, reqAmt, rate, interestAmount, total, monthly];
            const [result] = await pool.query(sql, params);

            return { success: true, id: result.insertId };
        } catch (err) {
            fastify.log.error('take-loan error', err);
            return reply.status(500).send({ error: 'Server error', details: err.message });
        }
    });

    fastify.get('/history-loan', async(req, reply) => {
        try {
            const [rows] = await pool.query('SELECT * FROM loans ORDER BY created_at ASC');
            const totalLoans = rows.length;
            const totalAmount = rows.reduce((sum, r) => sum + Number(r.requested_amount || 0), 0);
            return { totalLoans, totalAmount, loans: rows };
        } catch (err) {
            fastify.log.error(err);
            return reply.status(500).send({ error: 'Server error' });
        }
    });

    return fastify;
}

// Start server only after DB is ready
buildServer()
    .then((fastify) => {
        fastify.listen({ port: PORT, host: '0.0.0.0' }, (err, address) => {
            if (err) {
                fastify.log.error(err);
                process.exit(1);
            }
            fastify.log.info(`Server running at ${address}`);
        });
    })
    .catch((err) => {
        console.error('Server start failed', err);
        process.exit(1);
    });