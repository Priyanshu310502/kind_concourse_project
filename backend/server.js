const express = require('express');
const app = express();
app.use(express.json());

const PORT = process.env.PORT || 8000;


let notes = [];
let nextId = 1;


app.get('/health', (req, res) => { 
  console.log('Health check endpoint called');
  res.status(200).json({ status: 'ok' }) });


// --- CRUD routes ---
app.get('/notes', (req, res) => {
  res.json(notes);
});


app.post('/notes', (req, res) => {
  const { title, content } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });
  const note = { id: nextId++, title, content: content || '' };
  notes.push(note);
  res.status(201).json(note);
});


app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
