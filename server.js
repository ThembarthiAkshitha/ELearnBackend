const express = require('express')
const path = require('path')
const app = express()
app.use(express.json())
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const bcrypt = require('bcrypt')
const cors = require('cors')
const jwt = require('jsonwebtoken')

app.use(cors())

const dbPath = path.join(__dirname, 'sample.db')
let db = null

const createDbAndServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    })
    app.listen(3001, () => {
      console.log('Server is running on http://localhost:3001')
    })
  } catch (e) {
    console.log(`DB error: ${e.message}`)
    process.exit(-1)
  }
}

const convertCoursesObject = dbObject => {
  return {
    id: dbObject.id,
    courseName: dbObject.course_name,
    description: dbObject.description,
    instructorId: dbObject.instructor_id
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

app.post('/register/', async (request, response) => {
  const { name, email, password, role} = request.body
  console.log(request.body)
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
    response.send({
      message: `Created new user with ${newUserId}`,
    })
  } else {
    response.status(400);
    response.send({error_msg: "User already exists"});
    // console.log("user exists")
  }
})

app.post('/login/', async (request, response) => {
  const {email, password} = request.body

  const selectUserQuery = `
    SELECT * FROM user WHERE email = '${email}';
  `

  const dbUser = await db.get(selectUserQuery)

  if (dbUser === undefined) {
    response.status(400)
    response.send({
      error_msg: 'Invalid email',
    })
  } else {
    const isPasswordMatched = await bcrypt.compare(
      password,
      dbUser.password,
    )

    if (isPasswordMatched === true) {
      const payload = {
        email: dbUser.email,
      }
      const jwtToken = jwt.sign(payload, 'MY_SECRET_KEY')
      response.send({
        jwtToken: jwtToken,
        role: dbUser.role,
        id: dbUser.id,
      })
      
    } else {
      response.status(400)
      response.send({
        error_msg: 'Invalid password',
      })
    }
  }
}) 

app.get('/users/:userId/', async (request, response) => {
  let {userId} = request.params
  let userSelectingQuery = `
    select * from user where id = ${userId};
  `
  let userDetails = await db.get(userSelectingQuery)
  response.send({
    id: userDetails.id,
    name: userDetails.name,
    role: userDetails.role,
  })
})

app.get('/all-instructors/', async (request, response) => {
  const getInstructorsQuery = `
    SELECT *
    FROM user
    WHERE role = 'instructor';
  `

  const dbResponse = await db.all(getInstructorsQuery)

  response.send(
    dbResponse.map(each => ({
      id: each.id,
      name: each.name,
      email: each.email,
      role: each.role,
    })),
  )
})

app.post('/instructors/', async (request, response) => {
  const {name, email, password} = request.body

  const checkInstructorQuery = `
    SELECT * FROM user
    WHERE email = '${email}';
  `

  const dbInstructor = await db.get(checkInstructorQuery)

  if (dbInstructor !== undefined) {
    response.status(400)

    response.send({
      error_msg: 'Instructor already exists',
    })
  } else {
    const insertInstructorQuery = `
      INSERT INTO user (name, email, password, role)
      VALUES (
        '${name}',
        '${email}',
        '${password}',
        'instructor'
      );
    `

    await db.run(insertInstructorQuery)

    response.send('Instructor Added Successfully')
  }
})

app.put('/instructors/:instructorId/', async (request, response) => {
  const {instructorId} = request.params

  const {name, email, password} = request.body

  let updates = []

  if (name !== undefined) {
    updates.push(`name = '${name}'`)
  }

  if (email !== undefined) {
    updates.push(`email = '${email}'`)
  }

  if (password !== undefined) {
    updates.push(`password = '${password}'`)
  }

  const updateInstructorQuery = `
    UPDATE user
    SET ${updates.join(', ')}
    WHERE id = ${instructorId}
    AND role = 'instructor';
  `

  await db.run(updateInstructorQuery)

  response.send('Instructor Updated Successfully')
})

app.delete('/instructors/:instructorId/', async (request, response) => {
  const {instructorId} = request.params

  const deleteInstructorQuery = `
    DELETE FROM user
    WHERE id = ${instructorId}
    AND role = 'instructor';
  `

  await db.run(deleteInstructorQuery)

  response.send('Instructor Deleted Successfully')
})


app.get('/courses/', async (request, response) => {
  const userSelect = `
    select * from courses;
  `
  const dbResponse = await db.all(userSelect)
  response.send(dbResponse.map(each => convertCoursesObject(each)))
  console.log(dbResponse)
})

app.get('/students/', async (request, response) => {
  const getStudentsQuery = `
    SELECT * FROM user
    WHERE role = 'student';
  `

  const dbResponse = await db.all(getStudentsQuery)

  response.send(
    dbResponse.map(each => ({
      id: each.id,
      name: each.name,
      email: each.email,
    })),
  )
})


app.post('/courses/', async (request, response) => {
  const {courseName, description, instructorId} = request.body 
  const checkCourseQuery = `
    SELECT * FROM courses
    WHERE course_name = '${courseName}';
  `

  const dbCourse = await db.get(checkCourseQuery)

  if (dbCourse !== undefined) {
    response.status(400)

    response.send({
      error_msg: 'Course already exists',
    })
  } 
  else{
    const insertCourseQuery = `
      insert into courses (course_name, description, instructor_id) 
      values ('${courseName}','${description}', ${instructorId});
    `
    const dbObject = await db.run(insertCourseQuery)
    response.send("Inserted Successfuly")
  }
})

app.put('/courses/:courseId/', async (request, response) => {
  const {courseName, description, instructorId} = request.body 
  const {courseId} = request.params

  let updates = []

  if (courseName !== undefined) {
    updates.push(`course_name = '${courseName}'`)
  }

  if (description !== undefined) {
    updates.push(`description = '${description}'`)
  }

  if (instructorId !== undefined) {
    updates.push(`instructor_id = ${instructorId}`)
  }
  const updateCourseQuery = `
    update courses set ${updates.join(', ')}
    where id = ${courseId};
  `
  const dbObject = await db.run(updateCourseQuery)
  response.send("Updated Successfuly")
})

app.delete('/courses/:courseId/', async (request, response) => {
  const {courseId} = request.params
  const deletingQuery = `
    delete from courses where id = ${courseId};
  `
  await db.run(deletingQuery)
  response.send("Deleted Successfully")
})

app.get('/instructors/', async (request, response) => {
  const getInstructorQuery = `
    SELECT id, name
    FROM user
    WHERE role = 'instructor';
  `

  const dbResponse = await db.all(getInstructorQuery)

  response.send(dbResponse)
})


const convertQuizObject = dbObject => {
  return {
    id: dbObject.id,
    title: dbObject.title,
    courseId: dbObject.course_id,
    createdBy: dbObject.created_by,
    durationMinutes: dbObject.duration_minutes,
    passScore: dbObject.pass_score,
    noOfQuestions: dbObject.no_of_questions,
    createdAt: dbObject.created_at,
    updatedAt: dbObject.updated_at,
  }
}

/* GET ALL QUIZZES */

app.get('/quizzes/', async (request, response) => {
  const getQuizzesQuery = `
    SELECT * FROM quizzes;
  `

  const dbResponse = await db.all(getQuizzesQuery)

  response.send(dbResponse.map(each => convertQuizObject(each)))
})

/* GET SINGLE QUIZ */

app.get('/quizzes/:quizId/', async (request, response) => {
  const {quizId} = request.params

  const getQuizQuery = `
    SELECT * FROM quizzes
    WHERE id = ${quizId};
  `

  const dbResponse = await db.get(getQuizQuery)

  response.send(convertQuizObject(dbResponse))
})

/* CREATE QUIZ */

app.post('/quizzes/', async (request, response) => {
  try {
    const {
      title,
      courseId,
      createdBy,
      durationMinutes,
      passScore,
      noOfQuestions,
    } = request.body

    const addQuizQuery = `
      INSERT INTO quizzes (
        title,
        course_id,
        created_by,
        duration_minutes,
        pass_score,
        no_of_questions,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `

    await db.run(addQuizQuery, [
      title,
      courseId,
      createdBy,
      durationMinutes,
      passScore,
      noOfQuestions,
    ])

    response.status(201)
    response.send({
      message: 'Quiz Added Successfully',
    })
  } catch (error) {
    response.status(500)
    response.send({
      error: error.message,
    })
  }
})

/* UPDATE QUIZ */
app.put('/quizzes/:id/', async (request, response) => {
  try {
    const {id} = request.params

    const {
      title,
      courseId,
      durationMinutes,
      passScore,
      noOfQuestions,
    } = request.body

    const updateQuizQuery = `
      UPDATE quizzes
      SET
        title = ?,
        course_id = ?,
        duration_minutes = ?,
        pass_score = ?,
        no_of_questions = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `

    await db.run(updateQuizQuery, [
      title,
      courseId,
      durationMinutes,
      passScore,
      noOfQuestions,
      id,
    ])

    response.status(200)
    response.send({
      message: 'Quiz Updated Successfully',
    })
  } catch (error) {
    response.status(500)
    response.send({
      error: error.message,
    })
  }
})


/* DELETE QUIZ */

app.delete('/quizzes/:quizId/', async (request, response) => {
  const {quizId} = request.params

  const deleteQuizQuery = `
    DELETE FROM quizzes
    WHERE id = ${quizId};
  `

  await db.run(deleteQuizQuery)

  response.send('Quiz Deleted Successfully')
})


/* GET ALL QUESTIONS OF A QUIZ */

app.get('/quizzes/:quizId/questions/', async (request, response) => {
  const {quizId} = request.params

  const getQuestionsQuery = `
    SELECT
      questions.id,
      questions.question,
      questions.correct_option_id,
      options.id AS option_id,
      options.option_text
    FROM questions
    LEFT JOIN options
    ON questions.id = options.question_id
    WHERE questions.quiz_id = ${quizId}
    ORDER BY questions.id;
  `

  const dbResponse = await db.all(getQuestionsQuery)

  const formattedData = []

  dbResponse.forEach(each => {
    const existingQuestion = formattedData.find(
      item => item.id === each.id,
    )

    if (existingQuestion) {
      existingQuestion.options.push({
        id: each.option_id,
        optionText: each.option_text,
      })
    } else {
      formattedData.push({
        id: each.id,
        questionText: each.question,
        correctOptionId: each.correct_option_id,
        options: [
          {
            id: each.option_id,
            optionText: each.option_text,
          },
        ],
      })
    }
  })

  response.send(formattedData)
})

/* ADD QUESTION */

app.post('/questions/', async (request, response) => {
  const {
    quizId,
    questionText,
    options,
    correctOptionIndex,
  } = request.body

  const insertQuestionQuery = `
    INSERT INTO questions (
      quiz_id,
      question
    )
    VALUES (
      ${quizId},
      '${questionText}'
    );
  `

  const questionResponse = await db.run(insertQuestionQuery)

  const questionId = questionResponse.lastID

  let insertedOptionIds = []

  for (let eachOption of options) {
    const insertOptionQuery = `
      INSERT INTO options (
        question_id,
        option_text
      )
      VALUES (
        ${questionId},
        '${eachOption}'
      );
    `

    const optionResponse = await db.run(insertOptionQuery)

    insertedOptionIds.push(optionResponse.lastID)
  }

  const correctOptionId = insertedOptionIds[correctOptionIndex]

  const updateCorrectOptionQuery = `
    UPDATE questions
    SET correct_option_id = ${correctOptionId}
    WHERE id = ${questionId};
  `

  await db.run(updateCorrectOptionQuery)

  response.send({
    message: 'Question Added Successfully',
  })
})

/* UPDATE QUESTION */

app.put('/questions/:questionId/', async (request, response) => {
  try {
    const {questionId} = request.params

    const {
      questionText,
      options,
      correctOptionIndex,
    } = request.body

    const updateQuestionQuery = `
      UPDATE questions
      SET question = ?
      WHERE id = ?;
    `

    await db.run(updateQuestionQuery, [
      questionText,
      questionId,
    ])

    const deleteOptionsQuery = `
      DELETE FROM options
      WHERE question_id = ?;
    `

    await db.run(deleteOptionsQuery, [questionId])

    let insertedOptionIds = []

    for (let i = 0; i < options.length; i++) {
      const eachOption = options[i]

      const isCorrect =
        i === correctOptionIndex ? 1 : 0

      const insertOptionQuery = `
        INSERT INTO options (
          question_id,
          option_text,
          is_correct
        )
        VALUES (?, ?, ?);
      `

      const optionResponse = await db.run(
        insertOptionQuery,
        [questionId, eachOption, isCorrect],
      )

      insertedOptionIds.push(optionResponse.lastID)
    }

    const correctOptionId =
      insertedOptionIds[correctOptionIndex]

    const updateCorrectOptionQuery = `
      UPDATE questions
      SET correct_option_id = ?
      WHERE id = ?;
    `

    await db.run(updateCorrectOptionQuery, [
      correctOptionId,
      questionId,
    ])

    response.send({
      message: 'Question Updated Successfully',
    })
  } catch (error) {
    response.status(500).send({
      error: error.message,
    })
  }
})

/* DELETE QUESTION */

app.delete('/questions/:questionId/', async (request, response) => {
  const {questionId} = request.params

  const deleteOptionsQuery = `
    DELETE FROM options
    WHERE question_id = ${questionId};
  `

  await db.run(deleteOptionsQuery)

  const deleteQuestionQuery = `
    DELETE FROM questions
    WHERE id = ${questionId};
  `

  await db.run(deleteQuestionQuery)

  response.send({
    message: 'Question Deleted Successfully',
  })
})


/* GET ALL OPTIONS OF A QUESTION */

app.get('/quizzes/:quizId/questions/', async (request, response) => {
  try {
    const {quizId} = request.params

    const getQuestionsQuery = `
      SELECT
        questions.id,
        questions.question,
        questions.correct_option_id,
        options.id AS option_id,
        options.option_text
      FROM questions
      LEFT JOIN options
      ON questions.id = options.question_id
      WHERE questions.quiz_id = ?
      ORDER BY questions.id;
    `

    const dbResponse = await db.all(
      getQuestionsQuery,
      [quizId],
    )

    const formattedData = []

    dbResponse.forEach(each => {
      const existingQuestion = formattedData.find(
        item => item.id === each.id,
      )

      if (existingQuestion) {
        if (each.option_id !== null) {
          existingQuestion.options.push({
            id: each.option_id,
            optionText: each.option_text,
          })
        }
      } else {
        formattedData.push({
          id: each.id,
          questionText: each.question,
          correctOptionId: each.correct_option_id,
          options:
            each.option_id !== null
              ? [
                  {
                    id: each.option_id,
                    optionText: each.option_text,
                  },
                ]
              : [],
        })
      }
    })

    response.send(formattedData)
  } catch (error) {
    response.status(500).send({
      error: error.message,
    })
  }
})

/* ADD OPTION */

app.post('/questions/', async (request, response) => {
  try {
    const {
      quizId,
      questionText,
      options,
      correctOptionIndex,
    } = request.body

    const insertQuestionQuery = `
      INSERT INTO questions (
        quiz_id,
        question
      )
      VALUES (?, ?);
    `

    const questionResponse = await db.run(
      insertQuestionQuery,
      [quizId, questionText],
    )

    const questionId = questionResponse.lastID

    let insertedOptionIds = []

    for (let eachOption of options) {
      const insertOptionQuery = `
        INSERT INTO options (
          question_id,
          option_text
        )
        VALUES (?, ?);
      `

      const optionResponse = await db.run(
        insertOptionQuery,
        [questionId, eachOption],
      )

      insertedOptionIds.push(optionResponse.lastID)
    }

    const correctOptionId =
      insertedOptionIds[correctOptionIndex]

    const updateCorrectOptionQuery = `
      UPDATE questions
      SET correct_option_id = ?
      WHERE id = ?;
    `

    await db.run(updateCorrectOptionQuery, [
      correctOptionId,
      questionId,
    ])

    response.send({
      message: 'Question Added Successfully',
    })
  } catch (error) {
    response.status(500).send({
      error: error.message,
    })
  }
})

/* UPDATE OPTION */

app.post('/questions/', async (request, response) => {
  try {
    const {
      quizId,
      questionText,
      options,
      correctOptionIndex,
    } = request.body

    const insertQuestionQuery = `
      INSERT INTO questions (
        quiz_id,
        question
      )
      VALUES (?, ?);
    `

    const questionResponse = await db.run(
      insertQuestionQuery,
      [quizId, questionText],
    )

    const questionId = questionResponse.lastID

    let insertedOptionIds = []

    for (let eachOption of options) {
      const insertOptionQuery = `
        INSERT INTO options (
          question_id,
          option_text
        )
        VALUES (?, ?);
      `

      const optionResponse = await db.run(
        insertOptionQuery,
        [questionId, eachOption],
      )

      insertedOptionIds.push(optionResponse.lastID)
    }

    const correctOptionId =
      insertedOptionIds[correctOptionIndex]

    const updateCorrectOptionQuery = `
      UPDATE questions
      SET correct_option_id = ?
      WHERE id = ?;
    `

    await db.run(updateCorrectOptionQuery, [
      correctOptionId,
      questionId,
    ])

    response.send({
      message: 'Question Added Successfully',
    })
  } catch (error) {
    response.status(500).send({
      error: error.message,
    })
  }
})


/* DELETE OPTION */

app.delete('/options/:optionId/', async (request, response) => {
  const {optionId} = request.params

  const deleteOptionQuery = `
    DELETE FROM options
    WHERE id = ${optionId};
  `

  await db.run(deleteOptionQuery)

  response.send({
    message: 'Option Deleted Successfully',
  })
})

// app.post('/api/quizzes/:id/submit', async (request, response) => {
//   const {id} = request.params

//   const {
//     studentId,
//     answers,
//   } = request.body

//   const checkQuery = `
//     SELECT *
//     FROM scores
//     WHERE student_id = ${studentId}
//     AND quiz_id = ${id}
//     AND status = 'Passed';
//   `

//   const alreadyPassed = await db.get(checkQuery)

//   if (alreadyPassed) {
//     response.status(400).send({
//       error: 'Quiz already passed',
//     })

//     return
//   }

//   const questionsQuery = `
//     SELECT *
//     FROM questions
//     WHERE quiz_id = ${id};
//   `

//   const questions = await db.all(questionsQuery)

//   let score = 0

//   questions.forEach(eachQuestion => {
//     const selectedAnswer = answers.find(
//       each => each.questionId === eachQuestion.id,
//     )

//     if (
//       selectedAnswer.selectedOptionId ===
//       eachQuestion.correct_option_id
//     ) {
//       score += 10
//     }
//   })

//   const totalMarks = questions.length * 10
//   const passScore = 50

//   const status =
//     score >= passScore ? 'Passed' : 'Failed'

//   const attemptQuery = `
//     SELECT COUNT(*) AS count
//     FROM scores
//     WHERE student_id = ${studentId}
//     AND quiz_id = ${id};
//   `

//   const attemptData = await db.get(attemptQuery)

//   const attemptCount = attemptData.count + 1

//   const insertQuery = `
//     INSERT INTO scores (
//       student_id,
//       quiz_id,
//       score,
//       total_marks,
//       pass_score,
//       status,
//       attempt_count
//     )
//     VALUES (
//       ${studentId},
//       ${id},
//       ${score},
//       ${totalMarks},
//       ${passScore},
//       '${status}',
//       ${attemptCount}
//     );
//   `

//   await db.run(insertQuery)

//   response.send({
//     score,
//     totalMarks,
//     status,
//   })
// })

app.get('/results/:studentId', async (request, response) => {
  const {studentId} = request.params

  const query = `
    SELECT
      scores.id,
      quizzes.title,
      quizzes.topic,
      scores.score,
      scores.total_marks,
      scores.pass_score,
      scores.status,
      scores.attempt_count,
      scores.attempted_at
    FROM scores
    INNER JOIN quizzes
    ON scores.quiz_id = quizzes.id
    WHERE scores.student_id = ${studentId}
    ORDER BY scores.attempted_at DESC;
  `

  const data = await db.all(query)

  response.send(data)
})

app.get('/api/certificates/:studentId', async (request, response) => {
  const {studentId} = request.params

  const coursesQuery = `
    SELECT *
    FROM courses;
  `

  const courses = await db.all(coursesQuery)

  let certificates = []

  for (let eachCourse of courses) {
    const quizzesQuery = `
      SELECT *
      FROM quizzes
      WHERE course_id = ${eachCourse.id};
    `

    const quizzes = await db.all(quizzesQuery)

    let passedAll = true

    for (let eachQuiz of quizzes) {
      const scoreQuery = `
        SELECT *
        FROM scores
        WHERE student_id = ${studentId}
        AND quiz_id = ${eachQuiz.id}
        AND status = 'Passed';
      `

      const scoreData = await db.get(scoreQuery)

      if (!scoreData) {
        passedAll = false
      }
    }

    if (passedAll && quizzes.length > 0) {
      certificates.push({
        courseName: eachCourse.name,
        certificateName:
          `${eachCourse.name} Certificate`,
        completion: '100%',
      })
    }
  }

  response.send(certificates)
})

app.post('/quizzes/:id/submit', async (request, response) => {
  const {id} = request.params

  const {
    studentId,
    quizId,
    score,
    totalMarks,
    passScore,
    status,
  } = request.body
  const checkQuery = `
      SELECT *
      FROM scores
      WHERE student_id = ${studentId}
      AND quiz_id = ${quizId};
    `
  const existingScore = await db.get(checkQuery)

  if (existingScore) {
    if (existingScore.status === 'Passed') {
      response.status(400)
      response.send({
        error: 'Quiz already passed',
      })

      return
    }
     
     const updateQuery = `
      UPDATE scores
      SET
        score = ${score},
        total_marks = ${totalMarks},
        pass_score = ${passScore},
        status = '${status}',
        attempt_count = attempt_count + 1
      WHERE id = ${existingScore.id};
    `
     await db.run(updateQuery)
  } else {
    const insertQuery = `
      INSERT INTO scores (
        student_id,
        quiz_id,
        score,
        total_marks,
        pass_score,
        status
      )
    VALUES (
        ${studentId},
        ${quizId},
        ${score},
        ${totalMarks},
        ${passScore},
        '${status}'
      );
    `

    await db.run(insertQuery)
  }


 /* CERTIFICATE LOGIC */

  const getQuizQuery = `
    SELECT *
    FROM quizzes
    WHERE id = ${quizId};
  `

  const quizData = await db.get(getQuizQuery)
    const courseId = quizData.course_id

  const courseQuizzesQuery = `
    SELECT *
    FROM quizzes
    WHERE course_id = ${courseId};
  `

  const courseQuizzes = await db.all(
    courseQuizzesQuery,
  )
  let allPassed = true

  for (let eachQuiz of courseQuizzes) {
    const passedQuery = `
      SELECT *
      FROM scores
      WHERE student_id = ${studentId}
      AND quiz_id = ${eachQuiz.id}
      AND status = 'Passed';
    `
   const passedData = await db.get(passedQuery)

    if (!passedData) {
      allPassed = false
      break
    }
  }
  if (allPassed) {
    const existingCertificateQuery = `
      SELECT *
      FROM certificates
      WHERE student_id = ${studentId}
      AND course_id = ${courseId};
    `

    const existingCertificate = await db.get(
      existingCertificateQuery,
    )
        if (!existingCertificate) {
      const insertCertificateQuery = `
        INSERT INTO certificates (
          student_id,
          course_id,
          certificate_name
        )
        VALUES (
          ${studentId},
          ${courseId},
          'Course Completion Certificate'
        );
      `

      await db.run(insertCertificateQuery)
    }
  }

    response.send({
      message: 'Quiz Submitted Successfully',
    })
  })

  app.get('/results/:studentId', async (request, response) => {
  const {studentId} = request.params

  const query = `
    SELECT
      scores.*, quizzes.title
    FROM scores
    INNER JOIN quizzes
    ON quizzes.id = scores.quiz_id
    WHERE student_id = ${studentId};
  `

  const data = await db.all(query)
  response.send(data)
})

app.get('/certificates/:studentId', async (request, response) => {
  const {studentId} = request.params

  const query = `
    SELECT
      certificates.*,
      courses.course_name AS courseName
    FROM certificates
    INNER JOIN courses
    ON courses.id = certificates.course_id
    WHERE student_id = ${studentId};
  `

  const data = await db.all(query)

  response.send(data)
})


createDbAndServer()

module.exports = app                                                                                                                  

