require('dotenv').config();

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  console.log(options.method || 'GET', url, response.status, data || '');
  return { response, data };
}

async function main() {
  const login = await request('http://localhost:3001/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@ses.local', password: 'password123' })
  });

  const token = login.data.token;

  await request('http://localhost:3001/students');

  const enrollment = await request('http://localhost:3001/enrollments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ studentId: 1, term: '1st Semester', schoolYear: '2026-2027', amount: 18500 })
  });

  await request(`http://localhost:3001/enrollments/${enrollment.data.data.id}`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  await request('http://localhost:3001/enrollments/999999', {
    headers: { Authorization: `Bearer ${token}` }
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
