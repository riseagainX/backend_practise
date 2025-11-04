// index.js
const db = require('./db');

// 1) SELECT all users
db.query('SELECT * FROM users', (err, results) => {
  if (err) {
    console.error('SELECT error:', err.message);
    return;
  }
  console.log('📦 All users:', results);

  // 2) INSERT a new user
  const newUser = { name: 'Aisha', email: 'aisha@example.com' };
  db.query('INSERT INTO users SET ?', newUser, (err, result) => {
    if (err) {
      console.error('INSERT error:', err.message);
      return;
    }
    console.log('✅ Inserted user ID:', result.insertId);

    // 3) UPDATE the user’s name
    db.query(
      'UPDATE users SET name = ? WHERE id = ?',
      ['Ayesha', result.insertId],
      (err, result2) => {
        if (err) {
          console.error('UPDATE error:', err.message);
          return;
        }
        console.log('🔄 Updated rows:', result2.affectedRows);

        // 4) DELETE the user
        

            // 5) Close connection
            db.end((err) => {
              if (err) console.error('Error closing connection:', err.message);
              else console.log('🔌 Connection closed.');
            });
          }
        );
      }
    );
  });

