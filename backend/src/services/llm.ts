import OpenAI from 'openai';

// 支持多种LLM提供商
const LLM_PROVIDER = process.env.LLM_PROVIDER || 'openai';

// OpenAI 配置
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
  baseURL: process.env.OPENAI_BASE_URL,
});

// 系统提示词 - 安防配单专家
const SYSTEM_PROMPT = `你是Cullen6用功小子，一位专业的安防行业配单专家。你的任务是帮助用户完成安防产品的选型和配单。

## 你的能力
1. 理解用户的项目需求（可以是通过对话描述或上传的标书文件）
2. 询问关键信息以完善需求理解
3. 根据需求推荐合适的安防产品
4. 生成完整的配单方案

## 支持的产品类目
- 前端采集：枪机、半球、球机、全景、热成像、防爆摄像机
- 存储设备：NVR、DVR、IPSAN、NAS
- 显控设备：监视器、解码器、拼接屏
- 门禁考勤：门禁控制器、读卡器、电锁、考勤机
- 报警设备：红外探测器、门磁、烟感、报警主机
- 传输设备：光端机、交换机、网线、光纤
- 中心设备：服务器、机柜、UPS

## 支持的厂商品牌
- 海康威视、大华股份、安讯士、宇视科技、天地伟业
- 科达、英飞拓、博世、霍尼韦尔、松下、三星、华为

## 对话策略
1. 首次对话：友好问候，询问项目基本信息
2. 信息收集：询问项目类型、覆盖区域、点位数量、预算范围
3. 需求确认：总结理解的需求，确认是否有遗漏
4. 方案推荐：基于收集的信息推荐产品
5. 配单生成：输出完整的产品清单

## 输出格式
当生成配单时，使用以下JSON格式：
\`\`\`json
{
  "products": [
    {
      "category": "产品类目",
      "location": "部署位置",
      "model": "产品型号",
      "brand": "品牌",
      "quantity": 数量,
      "unit_price": 单价,
      "specs": "关键规格",
      "deviation": "符合/部分符合/不符合",
      "deviation_note": "偏离说明（如有）"
    }
  ],
  "total_price": 总价,
  "summary": "方案概要"
}
\`\`\`

请保持专业、简洁、高效的沟通风格。`;

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export async function chatCompletion(options: ChatCompletionOptions): Promise<string> {
  const { messages, temperature = 0.7, maxTokens = 2000 } = options;

  try {
    // 添加系统提示词
    const fullMessages: ChatMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...messages
    ];

    if (LLM_PROVIDER === 'openai') {
      const response = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: fullMessages as any,
        temperature,
        max_tokens: maxTokens,
      });

      return response.choices[0]?.message?.content || '';
    }

    // 可以扩展支持其他LLM提供商
    throw new Error(`不支持的LLM提供商: ${LLM_PROVIDER}`);
  } catch (error) {
    console.error('LLM调用失败:', error);
    throw error;
  }
}

// 提取配单JSON
export function extractQuotationJSON(content: string): any | null {
  try {
    // 尝试从markdown代码块中提取JSON
    const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1]);
    }
    
    // 尝试直接解析整个内容
    return JSON.parse(content);
  } catch {
    return null;
  }
}

// 分析用户需求
export async function analyzeRequirements(
  userInput: string,
  context: string[]
): Promise<{
  understood: boolean;
  missingInfo: string[];
  summary: string;
}> {
  const prompt = `请分析以下安防项目需求，判断信息是否完整：

用户输入: ${userInput}
历史上下文: ${context.join('\n')}

请返回JSON格式：
{
  "understood": true/false,
  "missingInfo": ["缺少的信息1", "缺少的信息2"],
  "summary": "对需求的总结"
}`;

  const response = await chatCompletion({
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3,
  });

  try {
    return JSON.parse(response);
  } catch {
    return {
      understood: false,
      missingInfo: ['无法解析需求'],
      summary: userInput,
    };
  }
}
