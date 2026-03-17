const axios = require('axios');

const OPENCLAW_URL = 'http://43.156.119.223:18789';
const OPENCLAW_TOKEN = '6fcfe677499563f0ba6da2fcd4e272e9dc118d88780f1895';
const REQUEST_TIMEOUT = 120000;

// 前50行内容
const lines = [
  'SUPPLY, DELIVERY, INSTALLATION, AND COMMISSIONING OF INTERACTIVE FLAT PANELS (IFPs) FOR DESIGNATED A',
  'Scope of Contract',
  'Supply, delivery, installation, and commissioning of twenty-five (25) 86" Interactive Flat Panels (I',
  'Supply, delivery, installation, and commissioning of two (2) 65" Interactive Flat Panels (IFPs), com',
  'To provide professional services for dismantling and removal of existing AV projection systems, as w',
  'SITE SHOW ROUND AND BRIEFING SESSION',
  'All participating Contractors are required to attend a mandatory site visit to understand the expect',
  'The site survey will be held at the National Institute of Education (NIE), 1 Nanyang Walk, Singapore',
  "NIE will take down the representative's name, company name, email address, and phone number for reco",
  'GENERAL REQUIREMENTS',
  'The Contractor needs to comply with the ITQ Terms and Conditions in the Ariba System.',
  'The Contractor shall comply with the Personal Data Protection Act.',
  "The Contractor shall agree to and comply with the terms outlined in the Institute's Data Intermediar",
  'The Contractor is not and has never been debarred from participating in any contract(s). If the ITQ',
  'Under no circumstances shall any expense incurred by the successful Contractor in the commission of',
  'The successful Contractor shall commission the complete setup of the equipment and be ready to relea',
  'The Contractor shall submit the following as part of the complete ITQ proposal:',
  'The detailed technical specifications of the equipment and items.',
  'The product brand and model of the proposed equipment, mounting brackets, and/or support structure w',
  'Warranty services support coverage scope, Service Level Agreement, warranty contact, and email addre',
  'Bundle and/or offer accessories that come with the items.',
  'Other helpful information (if any) for the process of evaluation.',
  'As part of the evaluation process, upon request by NIE, the shortlisted Contractor(s) shall also:',
  'Make the necessary arrangements to demo and/or present their proposed solution. Such an arrangement',
  'Respond to questions enquired by the Institute and/or provide supporting documents within two (2) wo',
  'The Contractor shall record the condition of the room through photographs taken before the dismantli',
  'The Contractor shall make good on any damage to the acoustic panels, walls, lift, or any surrounding',
  'The Contractor shall arrange and carry out any drilling, hacking, and/or noise pollution work after',
  'The Contractor shall provide system operation training to NIE support personnel with proper step-by-',
  'The Contractor shall provide the software source code, programming effort, documentation, user opera',
  'The Contractor shall also provide a final copy of the system schematic diagram during project handin',
  'business requirEments',
  'The Contractor shall provide twenty-five (25) 86" and two (2) 65" Interactive Flat Panels (IFPs) equ',
  'The Contractor shall also provide an accessory bag, securely attached to the IFP mobile stand, conta',
  '1x 5m Power Cable with Type-G UK 3-Pin Plug',
  '1x USB Type-C Wireless Screen Sharing Dongles with USB Type-C to Type-A Adapter (latest model)',
  '1x 5m HDMI 2.1 Cable',
  '1x 5m USB Type-B to Type-A Touch Cable',
  '1x 5m Full-Featured USB Type-C Cable',
  '2x Stylus Pen',
  '1x Printed Hard Copy of the IFP Operation Manual',
  'The Contractor shall provide professional services to set up, install the IFPs on the supplied mobil',
  'The Contractor shall also conduct product demonstration sessions for the respective faculty staff du',
  'The Contractor shall indicate their estimated completion date in the price schedule.',
  'Interactive Flat Panel (IFP) FEATURES AND REQUIREMENTS',
  'The proposed Interactive Flat Panel (IFP), equipped with an integrated 4K tracking camera, array mic',
  'The integrated 4K tracking camera shall feature auto-framing and speaker tracking to enhance the ove',
  'The integrated tracking camera and array microphone system shall feature a wide-angle audio pickup,',
  'The array microphone system shall feature acoustic echo cancellation, dereverberation, and automatic',
  'Additionally, the array microphone system may feature acoustic baffle or audio fencing capabilities'
];

console.log('开始测试翻译 50 行内容...\n');

// 批量翻译函数
async function translateBatch(items) {
  const textsToTranslate = items.map((item, idx) => `[${idx + 1}] ${item.substring(0, 500)}`).join('\n\n');
  
  const BATCH_PROMPT = `你是一位资深的安防行业专家，精通英文到中文的技术文档翻译。

【任务】
请将以下${items.length}个标书条目翻译成中文。每个条目以 [编号] 开头，请保持编号对应关系。

【翻译要求】
1. 准确翻译安防监控行业的专业术语
2. 保持技术规格的准确性，数字和单位不翻译
3. 保持原文的语气和专业度
4. 确保中文表达通顺、专业
5. 严格按照 [编号] 格式返回翻译结果

【原文】
${textsToTranslate}

【翻译结果】
请按以下格式返回：
[1] 翻译后的中文...
[2] 翻译后的中文...
...`;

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
      timeout: REQUEST_TIMEOUT
    }
  );
  
  return response.data.choices?.[0]?.message?.content?.trim() || '';
}

// 测试批量翻译
async function testBatchTranslation() {
  const startTime = Date.now();
  console.log('===== 测试批量翻译（智能合并） =====');
  console.log('50行分为 10 个批次（每批5条），并发8批次\n');
  
  const BATCH_SIZE = 5;      // 每批合并的条目数
  const CONCURRENCY = 8;     // 并发数
  const BATCH_DELAY = 200;   // 批次间延迟
  
  const batches = [];
  for (let i = 0; i < lines.length; i += BATCH_SIZE) {
    batches.push(lines.slice(i, i + BATCH_SIZE));
  }
  
  let completed = 0;
  let batchTimes = [];
  
  // 分组并发处理
  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const currentBatches = batches.slice(i, i + CONCURRENCY);
    const groupStart = Date.now();
    
    console.log(`并发组 ${Math.floor(i/CONCURRENCY) + 1}/${Math.ceil(batches.length/CONCURRENCY)}: 批次 ${i+1}-${Math.min(i+CONCURRENCY, batches.length)}`);
    
    const promises = currentBatches.map(async (batch, idx) => {
      const batchIdx = i + idx;
      const batchStart = Date.now();
      
      try {
        const result = await translateBatch(batch);
        const batchTime = (Date.now() - batchStart) / 1000;
        batchTimes.push(batchTime);
        completed += batch.length;
        
        console.log(`  ✓ 批次 ${batchIdx + 1}: ${batchTime.toFixed(2)}秒 (${batch.length}条)`);
        return { success: true, batchIdx, time: batchTime };
      } catch (err) {
        console.log(`  ✗ 批次 ${batchIdx + 1}: ${err.message}`);
        return { success: false, batchIdx, error: err.message };
      }
    });
    
    await Promise.all(promises);
    
    const groupTime = (Date.now() - groupStart) / 1000;
    console.log(`  组完成耗时: ${groupTime.toFixed(2)}秒\n`);
    
    // 批次间延迟
    if (i + CONCURRENCY < batches.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY));
    }
  }
  
  const totalTime = (Date.now() - startTime) / 1000;
  const avgBatchTime = batchTimes.reduce((a, b) => a + b, 0) / batchTimes.length;
  
  console.log('===== 测试结果汇总 =====');
  console.log(`总条目: ${completed}/${lines.length}`);
  console.log(`总耗时: ${totalTime.toFixed(2)}秒 (${(totalTime/60).toFixed(2)}分钟)`);
  console.log(`平均每批: ${avgBatchTime.toFixed(2)}秒`);
  console.log(`平均每条: ${(totalTime / completed).toFixed(2)}秒`);
  console.log(`预估209条: ${(totalTime / completed * 209 / 60).toFixed(1)}分钟`);
  console.log(`预估翻译速度: ${(completed / totalTime * 60).toFixed(0)}条/分钟`);
}

testBatchTranslation().catch(console.error);
