const axios = require('axios');

const OPENCLAW_URL = 'http://43.156.119.223:18789';
const OPENCLAW_TOKEN = '6fcfe677499563f0ba6da2fcd4e272e9dc118d88780f1895';

// 模拟50条标书内容（更接近实际场景）
const mockItems = [];
const sampleTexts = [
  'Scope of Contract',
  'Supply, delivery, installation, and commissioning of Interactive Flat Panels',
  'The Contractor shall comply with the ITQ Terms and Conditions',
  'The Contractor shall provide professional services for dismantling existing systems',
  'Site survey and briefing session requirements',
  'General Requirements for the project',
  'The Contractor shall comply with Personal Data Protection Act',
  'Warranty services support coverage scope and Service Level Agreement',
  'Technical specifications of the equipment',
  'Product demonstration and training requirements'
];

for (let i = 1; i <= 50; i++) {
  mockItems.push({
    clause_number: `${Math.floor(i/10) + 1}.${i % 10}`,
    level: i % 10 === 0 ? 1 : 2,
    type: i % 3 === 0 ? 'Content' : 'Heading',
    content: sampleTexts[i % sampleTexts.length] + ` for clause ${i}. Additional technical details and requirements.`
  });
}

// 优化的批量翻译
async function translateBatchOptimized(items) {
  const textsToTranslate = items.map((item, idx) => `[${idx + 1}]${item.content.substring(0, 600)}`).join('\n');
  
  const BATCH_PROMPT = `Translate the following ${items.length} tender entries from English to Chinese.
Rules: Camera→摄像机, Resolution→分辨率, PTZ→云台, NVR→网络录像机, keep numbers unchanged
Format: [1]中文 [2]中文 ...

Input:
${textsToTranslate}

Output:`;

  const response = await axios.post(
    `${OPENCLAW_URL}/v1/chat/completions`,
    {
      model: 'openclaw:main',
      messages: [{ role: 'user', content: BATCH_PROMPT }],
      temperature: 0.1,
      max_tokens: 3000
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

// 优化后的批量翻译流程
async function optimizedBatchTranslate(items) {
  const BATCH_CONCURRENCY = 5;
  const BATCH_ITEMS_COUNT = 10;
  const BATCH_DELAY = 100;
  
  const total = items.length;
  const results = new Array(total);
  let completed = 0;
  
  // 分组
  const batches = [];
  for (let i = 0; i < items.length; i += BATCH_ITEMS_COUNT) {
    batches.push(items.slice(i, i + BATCH_ITEMS_COUNT));
  }
  
  console.log(`总条目: ${total}, 批次: ${batches.length} (${BATCH_ITEMS_COUNT}条/批, ${BATCH_CONCURRENCY}并发)\n`);
  
  const startTime = Date.now();
  
  for (let i = 0; i < batches.length; i += BATCH_CONCURRENCY) {
    const currentBatches = batches.slice(i, i + BATCH_CONCURRENCY);
    const groupStart = Date.now();
    
    const promises = currentBatches.map(async (batch, idx) => {
      const batchStart = Date.now();
      try {
        await translateBatchOptimized(batch);
        const batchTime = Date.now() - batchStart;
        completed += batch.length;
        return { success: true, time: batchTime, size: batch.length };
      } catch (err) {
        return { success: false, error: err.message, size: batch.length };
      }
    });
    
    const results = await Promise.all(promises);
    const groupTime = Date.now() - groupStart;
    
    const avgBatchTime = results.filter(r => r.success).reduce((a, r) => a + r.time, 0) / results.filter(r => r.success).length;
    console.log(`组 ${Math.floor(i/BATCH_CONCURRENCY) + 1}/${Math.ceil(batches.length/BATCH_CONCURRENCY)}: ` +
                `${results.filter(r => r.success).length}/${results.length} 成功, ` +
                `组耗时 ${groupTime}ms, 平均批耗时 ${avgBatchTime.toFixed(0)}ms, ` +
                `进度 ${completed}/${total}`);
    
    if (i + BATCH_CONCURRENCY < batches.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY));
    }
  }
  
  const totalTime = (Date.now() - startTime) / 1000;
  console.log(`\n===== 测试结果 =====`);
  console.log(`总耗时: ${totalTime.toFixed(2)}秒 (${(totalTime/60).toFixed(2)}分钟)`);
  console.log(`平均速度: ${(total/totalTime).toFixed(1)}条/秒 (${(total/totalTime*60).toFixed(0)}条/分钟)`);
  console.log(`预估209条: ${(totalTime/total*209).toFixed(0)}秒 (${(totalTime/total*209/60).toFixed(1)}分钟)`);
  
  return totalTime;
}

async function runTest() {
  console.log('===== 优化后端翻译速度测试 =====\n');
  console.log('测试内容：翻译50条标书内容');
  console.log('优化策略：10条/批 x 5并发 + 精简Prompt\n');
  
  await optimizedBatchTranslate(mockItems);
}

runTest().catch(console.error);
