import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';

let db: Database<sqlite3.Database, sqlite3.Statement>;

export function getTenderDatabase(): Database<sqlite3.Database, sqlite3.Statement> {
  return db;
}

export async function initializeTenderTables(existingDb: Database<sqlite3.Database, sqlite3.Statement>) {
  db = existingDb;

  // 创建标书文档表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tender_documents (
      id TEXT PRIMARY KEY,
      user_id INTEGER,
      original_filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER,
      status TEXT DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'analyzing', 'analyzed', 'extracting', 'completed', 'error')),
      structure_analysis TEXT,
      summary TEXT,
      error_message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建标书内容结构表（目录/章节）
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tender_structure (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      parent_id TEXT,
      clause_number TEXT,
      title TEXT NOT NULL,
      level INTEGER DEFAULT 0,
      content_type TEXT DEFAULT 'heading' CHECK (content_type IN ('heading', 'content')),
      page_number INTEGER,
      is_selected INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (document_id) REFERENCES tender_documents(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES tender_structure(id) ON DELETE CASCADE
    )
  `);

  // 创建标书提取内容表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tender_extractions (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      structure_id TEXT,
      clause_number TEXT,
      level INTEGER DEFAULT 0,
      content_original TEXT NOT NULL,
      content_chinese TEXT,
      translation_status TEXT DEFAULT 'pending' CHECK (translation_status IN ('pending', 'translating', 'completed', 'error')),
      compliance TEXT,
      remarks TEXT,
      order_index INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (document_id) REFERENCES tender_documents(id) ON DELETE CASCADE,
      FOREIGN KEY (structure_id) REFERENCES tender_structure(id) ON DELETE SET NULL
    )
  `);

  // 创建索引
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_tender_documents_user_id ON tender_documents(user_id)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_tender_documents_status ON tender_documents(status)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_tender_structure_document_id ON tender_structure(document_id)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_tender_structure_parent_id ON tender_structure(parent_id)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_tender_extractions_document_id ON tender_extractions(document_id)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_tender_extractions_structure_id ON tender_extractions(structure_id)`);

  // 迁移：添加 summary 列（如果不存在）
  try {
    await db.exec(`ALTER TABLE tender_documents ADD COLUMN summary TEXT`);
    console.log('迁移：已添加 summary 列到 tender_documents 表');
  } catch (e: any) {
    // 列已存在，忽略错误 (SQLite 错误消息: "duplicate column name: summary")
    const errorMsg = e.message || '';
    if (errorMsg.includes('duplicate column') || errorMsg.includes('already exists')) {
      console.log('迁移检查：summary 列已存在');
    } else {
      console.log('迁移警告:', errorMsg);
    }
  }

  console.log('标书相关数据表初始化完成');
}

export interface TenderDocument {
  id: string;
  user_id: number;
  original_filename: string;
  stored_filename: string;
  file_path: string;
  file_type: string;
  file_size: number;
  status: 'uploaded' | 'analyzing' | 'analyzed' | 'extracting' | 'completed' | 'error';
  structure_analysis?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

export interface TenderStructure {
  id: string;
  document_id: string;
  parent_id?: string;
  clause_number?: string;
  title: string;
  level: number;
  content_type: 'heading' | 'content';
  page_number?: number;
  is_selected: boolean;
  children?: TenderStructure[];
}

export interface TenderExtraction {
  id: string;
  document_id: string;
  structure_id?: string;
  clause_number?: string;
  level: number;
  content_original: string;
  content_chinese?: string;
  translation_status: 'pending' | 'translating' | 'completed' | 'error';
  compliance?: string;
  remarks?: string;
  order_index: number;
}
