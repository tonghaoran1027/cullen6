import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';

let db: Database<sqlite3.Database, sqlite3.Statement>;

export function getDatabase(): Database<sqlite3.Database, sqlite3.Statement> {
  return db;
}

export async function initializeDatabase() {
  const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/cullen6.db');
  
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  // 创建产品表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      model TEXT NOT NULL UNIQUE,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT,
      specs TEXT, -- JSON格式存储规格
      price REAL,
      stock INTEGER DEFAULT 0,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建对话表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT,
      user_id TEXT,
      status TEXT DEFAULT 'active',
      context TEXT, -- JSON格式存储对话上下文
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建消息表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL, -- 'user' | 'assistant' | 'system'
      content TEXT NOT NULL,
      attachments TEXT, -- JSON格式存储附件
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    )
  `);

  // 创建配单表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      title TEXT,
      products TEXT, -- JSON格式存储产品列表
      total_price REAL,
      deviation_analysis TEXT, -- JSON格式存储偏离分析
      status TEXT DEFAULT 'draft',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    )
  `);

  // 插入示例产品数据
  await seedProducts();

  // 创建用户表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      company TEXT,
      phone TEXT,
      role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建用户索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)`);

  // 修改对话表，添加外键关联
  await db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT,
      user_id INTEGER,
      status TEXT DEFAULT 'active',
      context TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  return db;
}

async function seedProducts() {
  const count = await db.get('SELECT COUNT(*) as count FROM products');
  if (count.count > 0) return;

  const sampleProducts = [
    {
      id: '1',
      name: '400万红外枪型摄像机',
      model: 'DS-2CD3T46WDV3-I3',
      brand: '海康威视',
      category: '前端采集',
      subcategory: '枪机',
      specs: JSON.stringify({
        resolution: '2560×1440',
        lens: '2.8mm/4mm/6mm可选',
        ir: '50米红外',
        protection: 'IP67',
        codec: 'H.265+/H.264+'
      }),
      price: 380,
      stock: 1000,
      description: '400万高清红外枪机，适用于室外监控场景'
    },
    {
      id: '2',
      name: '400万红外半球摄像机',
      model: 'DS-2CD2346WDV3-I',
      brand: '海康威视',
      category: '前端采集',
      subcategory: '半球',
      specs: JSON.stringify({
        resolution: '2560×1440',
        lens: '2.8mm/4mm可选',
        ir: '30米红外',
        protection: 'IP67',
        codec: 'H.265+/H.264+'
      }),
      price: 420,
      stock: 800,
      description: '400万高清红外半球，适用于室内监控场景'
    },
    {
      id: '3',
      name: '32路网络硬盘录像机',
      model: 'DS-8632N-I8',
      brand: '海康威视',
      category: '存储设备',
      subcategory: 'NVR',
      specs: JSON.stringify({
        channels: 32,
        resolution: '8MP',
        hdd_bays: 8,
        max_capacity: '80TB',
        network: '2×千兆网口'
      }),
      price: 2800,
      stock: 200,
      description: '32路高清NVR，支持8盘位存储'
    },
    {
      id: '4',
      name: '400万红外枪型摄像机',
      model: 'DH-IPC-HFW2433M-I1',
      brand: '大华',
      category: '前端采集',
      subcategory: '枪机',
      specs: JSON.stringify({
        resolution: '2560×1440',
        lens: '3.6mm',
        ir: '50米红外',
        protection: 'IP67',
        codec: 'H.265'
      }),
      price: 350,
      stock: 1200,
      description: '大华400万红外枪机，性价比之选'
    },
    {
      id: '5',
      name: '网络枪机',
      model: 'AXIS P1448-LE',
      brand: '安讯士',
      category: '前端采集',
      subcategory: '枪机',
      specs: JSON.stringify({
        resolution: '3840×2160',
        lens: '2.8-8.5mm变焦',
        ir: '50米红外',
        protection: 'IP66/67',
        codec: 'H.265/H.264'
      }),
      price: 4500,
      stock: 100,
      description: '安讯士4K高清枪机，适用于高端项目'
    },
    {
      id: '6',
      name: '门禁控制器',
      model: 'DS-K1T671M',
      brand: '海康威视',
      category: '门禁考勤',
      subcategory: '门禁控制器',
      specs: JSON.stringify({
        identification: '人脸/卡片/密码',
        capacity: '5000人脸/10000卡片',
        screen: '7寸触摸屏',
        interface: 'TCP/IP,Wiegand'
      }),
      price: 1800,
      stock: 300,
      description: '人脸识别门禁一体机'
    },
    {
      id: '7',
      name: '监控级硬盘',
      model: 'ST8000VX004',
      brand: '希捷',
      category: '存储设备',
      subcategory: '硬盘',
      specs: JSON.stringify({
        capacity: '8TB',
        interface: 'SATA 6Gb/s',
        rpm: '5400',
        workload: '180TB/年'
      }),
      price: 1200,
      stock: 500,
      description: '8TB监控专用硬盘'
    },
    {
      id: '8',
      name: 'PoE交换机',
      model: 'DS-3E0318P-E',
      brand: '海康威视',
      category: '传输设备',
      subcategory: '交换机',
      specs: JSON.stringify({
        ports: '16口百兆PoE+2口千兆上联',
        poe_power: '230W',
        standard: 'IEEE 802.3af/at'
      }),
      price: 980,
      stock: 400,
      description: '16口PoE交换机，适合中小型项目'
    }
  ];

  for (const product of sampleProducts) {
    await db.run(
      `INSERT OR IGNORE INTO products (id, name, model, brand, category, subcategory, specs, price, stock, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [product.id, product.name, product.model, product.brand, product.category, 
       product.subcategory, product.specs, product.price, product.stock, product.description]
    );
  }

  console.log('示例产品数据已插入');
}

export function getDb() {
  return db;
}
