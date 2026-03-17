const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

const API_URL = 'http://localhost:3001/api';
const TOKEN = process.env.TEST_TOKEN || '';

// 模拟前端完整流程测试
async function testEndToEnd() {
  console.log('===== 端到端翻译流程测试 =====\n');
  
  const totalStart = Date.now();
  
  // 1. 创建模拟的提取条目（25条）
  const mockItems = [];
  for (let i = 1; i <= 25; i++) {
    mockItems.push({
      clause_number: `${i}`,
      level: i <= 5 ? 1 : 2,
      type: i % 3 === 0 ? 'Content' : 'Heading',
      content: `Sample requirement text for clause ${i}. The Contractor shall provide professional services including installation, configuration, and testing of equipment.`
    });
  }
  
  console.log('模拟 25 条标书内容提取...');
  console.log(`总字符数: ${mockItems.reduce((sum, item) => sum + item.content.length, 0)}\n`);
  
  // 2. 模拟后端翻译处理流程
  const OPENCLAW_URL = 'http://43.156.119.223:18789';
  const OPENCLAW_TOKEN = '6fcfe677499563f0ba6da2fcd4e272e9dc118d88780f1895';
  
  // 批量翻译函数
  async function translateBatch(items) {
    const textsToTranslate = items.map((item, idx) => `[${idx + 1}] ${item.content.substring(0, 500)}`).join('\n\n');
    
    const BATCH_PROMPT = `你是一位资深的安防行业专家，精通英文到中文的技术文档翻译。

【任务】
请将以下${items.length}个标书条目翻译成中文。

【原文】
${textsToTranslate}

【翻译结果】格式：[1] 中文... [2] 中文...`;

    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [{ role: 'user', content: BATCH_PROMPT }],
        temperature: 0.3,
        max_tokens: 4000
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 120000
      }
    );
    
    return response.data.choices?.[0]?.message?.content?.trim() || '';
  }
  
  // 测试不同的批量策略
  console.log('测试策略1: 当前后端逻辑（5条/批，并发8）');
  const strategy1Start = Date.now();
  
  const BATCH_SIZE = 5;
  const CONCURRENCY = 8;
  const BATCH_DELAY = 200;
  
  const batches = [];
  for (let i = 0; i < mockItems.length; i += BATCH_SIZE) {
    batches.push(mockItems.slice(i, i + BATCH_SIZE));
  }
  
  let completed = 0;
  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const currentBatches = batches.slice(i, i + CONCURRENCY);
    
    await Promise.all(currentBatches.map(async (batch) => {
      try {
        await translateBatch(batch);
        completed += batch.length;
      } catch (err) {
        console.log('翻译失败:', err.message);
      }
    }));
    
    if (i + CONCURRENCY < batches.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY));
    }
  }
  
  const strategy1Time = (Date.now() - strategy1Start) / 1000;
  console.log(`  完成25条耗时: ${strategy1Time.toFixed(2)}秒\n`);
  
  // 策略2: 更大的批次
  console.log('测试策略2: 更大批次（10条/批，并发5）');
  const strategy2Start = Date.now();
  
  const BATCH_SIZE_2 = 10;
  const CONCURRENCY_2 = 5;
  
  const batches2 = [];
  for (let i = 0; i < mockItems.length; i += BATCH_SIZE_2) {
    batches2.push(mockItems.slice(i, i + BATCH_SIZE_2));
  }
  
  completed = 0;
  for (let i = 0; i < batches2.length; i += CONCURRENCY_2) {
    const currentBatches = batches2.slice(i, i + CONCURRENCY_2);
    
    await Promise.all(currentBatches.map(async (batch) => {
      try {
        await translateBatch(batch);
        completed += batch.length;
      } catch (err) {
        console.log('翻译失败:', err.message);
      }
    }));
  }
  
  const strategy2Time = (Date.now() - strategy2Start) / 1000;
  console.log(`  完成25条耗时: ${strategy2Time.toFixed(2)}秒\n`);
  
  // 策略3: 单条并行（最大并发）
  console.log('测试策略3: 单条高并发（25条同时请求）');
  const strategy3Start = Date.now();
  
  async function translateSingle(text) {
    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [{ 
          role: 'user', 
          content: `Translate to Chinese:\n${text}` 
        }],
        temperature: 0.3,
        max_tokens: 500
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );
    return response.data.choices?.[0]?.message?.content?.trim();
  }
  
  // 同时发送25个请求
  try {
    await Promise.all(mockItems.map(item => translateSingle(item.content)));
  } catch (err) {
    console.log('部分请求失败:', err.message);
  }
  
  const strategy3Time = (Date.now() - strategy3Start) / 1000;
  console.log(`  完成25条耗时: ${strategy3Time.toFixed(2)}秒\n`);
  
  const totalTime = (Date.now() - totalStart) / 1000;
  
  console.log('===== 测试总结 =====');
  console.log(`策略1 (5条/批x8并发): ${strategy1Time.toFixed(2)}秒`);
  console.log(`策略2 (10条/批x5并发): ${strategy2Time.toFixed(2)}秒`);
  console.log(`策略3 (25条同时请求):  ${strategy3Time.toFixed(2)}秒`);
  console.log(`\n总测试耗时: ${totalTime.toFixed(2)}秒`);
}

testEndToEnd().catch(console.error);
