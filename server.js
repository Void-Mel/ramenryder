'use strict';

const express  = require('express');
const Database = require('better-sqlite3');
const path     = require('path');

const app  = express();
const PORT = 3000;

const db = new Database(path.join(__dirname, 'ramen.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS bowls (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    broth      TEXT NOT NULL,
    noodle     TEXT NOT NULL,
    spice      INTEGER NOT NULL,
    size       TEXT NOT NULL,
    price      INTEGER NOT NULL,
    notes      TEXT DEFAULT '',
    toppings   TEXT DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )
`);

app.use(express.json());
app.use(express.static(__dirname));


function rowToBowl(row) {
  return {
    id:        row.id,
    name:      row.name,
    broth:     row.broth,
    noodle:    row.noodle,
    spice:     row.spice,
    size:      row.size,
    price:     row.price,
    notes:     row.notes,
    toppings:  JSON.parse(row.toppings),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}


app.get('/api/bowls', (req, res) => {
  const rows = db.prepare('SELECT * FROM bowls ORDER BY created_at DESC').all();
  res.json(rows.map(rowToBowl));
});

app.post('/api/bowls', (req, res) => {
  const { id, name, broth, noodle, spice, size, price, notes, toppings, createdAt, updatedAt } = req.body;
  db.prepare(`
    INSERT INTO bowls (id, name, broth, noodle, spice, size, price, notes, toppings, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, broth, noodle, spice, size, price, notes || '', JSON.stringify(toppings || []), createdAt, updatedAt);

  res.status(201).json(rowToBowl(db.prepare('SELECT * FROM bowls WHERE id = ?').get(id)));
});

app.put('/api/bowls/:id', (req, res) => {
  const { id } = req.params;
  const { name, broth, noodle, spice, size, price, notes, toppings, updatedAt } = req.body;

  const result = db.prepare(`
    UPDATE bowls SET name=?, broth=?, noodle=?, spice=?, size=?, price=?, notes=?, toppings=?, updated_at=?
    WHERE id=?
  `).run(name, broth, noodle, spice, size, price, notes || '', JSON.stringify(toppings || []), updatedAt, id);

  if (result.changes === 0) return res.status(404).json({ error: 'Bowl not found' });
  res.json(rowToBowl(db.prepare('SELECT * FROM bowls WHERE id = ?').get(id)));
});

app.delete('/api/bowls/:id', (req, res) => {
  const { id } = req.params;
  const result = db.prepare('DELETE FROM bowls WHERE id = ?').run(id);
  if (result.changes === 0) return res.status(404).json({ error: 'Bowl not found' });
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`Ramen Ryder running at http://localhost:${PORT}`);
});
