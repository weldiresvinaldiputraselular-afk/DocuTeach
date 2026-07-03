const bcrypt = require('bcryptjs');

const password = 'admin123';

bcrypt.hash(password, 10, (err, hash) => {
    if (err) {
        console.error('Error:', err);
        return;
    }
    console.log('Password:', password);
    console.log('Hash:', hash);
    console.log('\nGunakan hash ini untuk update database:');
    console.log(`UPDATE users SET password_hash = '${hash}' WHERE username = 'admin';`);
});