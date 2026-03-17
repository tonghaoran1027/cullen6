import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';
import { initializeTenderTables } from './tenderDatabase';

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

  // 启用外键约束
  await db.exec('PRAGMA foreign_keys = ON');

  // 创建用户表（先创建，因为其他表依赖它）
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      company TEXT,
      phone TEXT,
      role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      email_verified INTEGER DEFAULT 0,
      email_verified_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建验证码表（邮箱验证、密码重置）
  await db.exec(`
    CREATE TABLE IF NOT EXISTS verification_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('email_verify', 'password_reset')),
      used INTEGER DEFAULT 0,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建验证码索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_verification_codes_email ON verification_codes(email)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_verification_codes_code ON verification_codes(code)`);

  // 创建用户索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)`);

  // 创建产品表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      model TEXT NOT NULL UNIQUE,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT,
      specs TEXT,
      price REAL,
      stock INTEGER DEFAULT 0,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建产品索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand)`);

  // 创建对话表（带外键关联）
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

  // 创建对话索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at)`);

  // 创建消息表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      attachments TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    )
  `);

  // 创建消息索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at)`);

  // 创建配单表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      title TEXT,
      products TEXT,
      total_price REAL,
      deviation_analysis TEXT,
      status TEXT DEFAULT 'draft',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    )
  `);

  // 创建配单索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_quotations_conversation_id ON quotations(conversation_id)`);

  // 插入示例产品数据
  await seedProducts();

  // 初始化标书相关表
  await initializeTenderTables(db);

  // 迁移：为用户表添加 email_verified 字段
  try {
    await db.exec(`ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1`);
    await db.exec(`ALTER TABLE users ADD COLUMN email_verified_at DATETIME`);
    console.log('迁移：已添加邮箱验证字段到 users 表');
    // 将现有用户标记为已验证
    await db.exec(`UPDATE users SET email_verified = 1, email_verified_at = created_at WHERE email_verified IS NULL`);
  } catch (e: any) {
    if (e.message.includes('duplicate column')) {
      console.log('迁移检查：邮箱验证字段已存在');
    }
  }

  console.log('数据库初始化完成，表和索引已创建');
  return db;
}

// 示例产品数据
const SAMPLE_PRODUCTS = [
  {
    id: '1',
    name: '400万红外枪型摄像机',
    model: 'DS-2CD3T46WDV3-I3',
    brand: '海康威视',
    category: '前端采集',
    subcategory: '枪机',
    specs: {
      resolution: '2560×1440',
      lens: '2.8mm/4mm/6mm可选',
      ir: '50米红外',
      protection: 'IP67',
      codec: 'H.265+/H.264+'
    },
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
    specs: {
      resolution: '2560×1440',
      lens: '2.8mm/4mm可选',
      ir: '30米红外',
      protection: 'IP67',
      codec: 'H.265+/H.264+'
    },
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
    specs: {
      channels: 32,
      resolution: '8MP',
      hdd_bays: 8,
      max_capacity: '80TB',
      network: '2×千兆网口'
    },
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
    specs: {
      resolution: '2560×1440',
      lens: '3.6mm',
      ir: '50米红外',
      protection: 'IP67',
      codec: 'H.265'
    },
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
    specs: {
      resolution: '3840×2160',
      lens: '2.8-8.5mm变焦',
      ir: '50米红外',
      protection: 'IP66/67',
      codec: 'H.265/H.264'
    },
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
    specs: {
      identification: '人脸/卡片/密码',
      capacity: '5000人脸/10000卡片',
      screen: '7寸触摸屏',
      interface: 'TCP/IP,Wiegand'
    },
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
    specs: {
      capacity: '8TB',
      interface: 'SATA 6Gb/s',
      rpm: '5400',
      workload: '180TB/年'
    },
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
    specs: {
      ports: '16口百兆PoE+2口千兆上联',
      poe_power: '230W',
      standard: 'IEEE 802.3af/at'
    },
    price: 980,
    stock: 400,
    description: '16口PoE交换机，适合中小型项目'
  }
];

async function seedProducts(): Promise<void> {
  const result = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM products');
  if (!result || result.count > 0) return;

  const insertSql = `
    INSERT OR IGNORE INTO products (id, name, model, brand, category, subcategory, specs, price, stock, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  for (const product of SAMPLE_PRODUCTS) {
    await db.run(insertSql, [
      product.id,
      product.name,
      product.model,
      product.brand,
      product.category,
      product.subcategory,
      JSON.stringify(product.specs),
      product.price,
      product.stock,
      product.description
    ]);
  }

  console.log(`示例产品数据已插入: ${SAMPLE_PRODUCTS.length} 条`);
}

export function getDb() {
  return db;
}
