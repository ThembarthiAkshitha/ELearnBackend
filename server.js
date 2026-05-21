const express = require('express')
const path = require('path')
const app = express()
app.use(express.json())
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const bcrypt = require('bcrypt')

const dbPath = path.join(__dirname, 'sample.db')
let db = null

const createDbAndServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    })
    app.listen(3000, () => {
      console.log('Server is running on http://localhost:3000')
    })
  } catch (e) {
    console.log(`DB error: ${e.message}`)
    process.exit(-1)
  }
}

app.get('/users/', async (request, response) => {
  const userSelect = `
    select * from user;
  `
  const dbResponse = await db.all(userSelect)
  response.send(dbResponse)
  console.log("there is no data")
})

app.post('/users/', async (request, response) => {
  const { name, email, password, role} = request.body
  const hashedPassword = await bcrypt.hash(password, 10);
  const selectUserQuery = `SELECT * FROM user WHERE name = '${name}'`;
  const dbUser = await db.get(selectUserQuery);
  if (dbUser === undefined) {
    const insertingQuery = `
      INSERT INTO user (name, email, password, role)
      VALUES ('${name}', '${email}', '${hashedPassword}', '${role}');
    `
    const dbResponse = await db.run(insertingQuery);
    const newUserId = dbResponse.lastID;
    response.send(`Created new user with ${newUserId}`);
    console.log("user added")
  } else {
    response.status(400);
    response.send("User already exists");
    console.log("user exists")
  }
})

createDbAndServer()

module.exports = app



