const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

async function fixCategories() {
  const dbPath = path.join(__dirname, '../data/cullen6.db');
  const db = await open({ filename: dbPath, driver: sqlite3.Database });
  
  // Find all cameras that should be PTZ based on description/specs
  const candidates = await db.all(`
    SELECT id, model, specs, description, subcategory FROM products
    WHERE (description LIKE '%PTZ%' OR specs LIKE '%PTZ%' 
           OR description LIKE '%pan%' OR specs LIKE '%pan%'
           OR description LIKE '%tilt%' OR specs LIKE '%tilt%'
           OR model LIKE '%PTRZ%')
  `);
  
  console.log('Found', candidates.length, 'potential PTZ cameras to recategorize');
  
  let updated = 0;
  for (const p of candidates) {
    const desc = (p.description || '').toLowerCase();
    const specs = (p.specs || '').toLowerCase();
    const model = p.model.toUpperCase();
    
    // Check if it's truly a PTZ
    const isPTZ = /ptz|pan.*tilt|ptrz|motorized.*pan/i.test(desc + ' ' + specs + ' ' + model);
    
    if (isPTZ && p.subcategory !== '球机/PTZ') {
      await db.run(`UPDATE products SET subcategory = ? WHERE id = ?`, ['球机/PTZ', p.id]);
      console.log('  Updated:', p.model, 'from', p.subcategory, 'to 球机/PTZ');
      updated++;
    }
  }
  
  console.log('\nUpdated', updated, 'products');
  
  // Show PTZ count
  const count = await db.get(`SELECT COUNT(*) as count FROM products WHERE subcategory = '球机/PTZ'`);
  console.log('Total PTZ cameras now:', count.count);
  
  await db.close();
}

fixCategories().catch(console.error);
