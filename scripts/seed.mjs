import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';

const sql = neon(process.env.DATABASE_URL);
const items = JSON.parse(readFileSync(new URL('./items.json', import.meta.url), 'utf8'));

const hash = (pw) => bcrypt.hashSync(pw, 10);

const owner = await sql`
  INSERT INTO users (email, name, password_hash, role)
  VALUES ('owner@konter.test', 'Owner ADA CELL', ${hash('owner123')}, 'owner')
  ON CONFLICT (email) DO NOTHING RETURNING id`;
const emp = await sql`
  INSERT INTO users (email, name, password_hash, role)
  VALUES ('karyawan@konter.test', 'Karyawan ADA CELL', ${hash('karyawan123')}, 'employee')
  ON CONFLICT (email) DO NOTHING RETURNING id`;
console.log('users:', owner.length, emp.length);

await sql`
  INSERT INTO settings (key, value) VALUES ('allow_employee_edit_sales', 'false')
  ON CONFLICT (key) DO NOTHING`;

const existing = await sql`SELECT count(*)::int AS n FROM products`;
if (existing[0].n === 0) {
  for (const it of items) {
    await sql`
      INSERT INTO products (name, category, provider, cost_price, sell_price, stock)
      VALUES (${it.name}, ${it.category}, ${it.category.split(' ')[0]}, ${it.cost}, ${it.sell}, ${Math.floor(Math.random() * 4) + 1})`;
  }
  console.log('seeded products:', items.length);
} else {
  console.log('products already exist:', existing[0].n);
}
