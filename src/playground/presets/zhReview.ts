// 中文商品评论 · 情感+星级+方面
import type { Preset } from './common'
import { e, b, int } from './common'

export const zhReview: Preset = {
  id: 'zh-review', name: '中文商品评论 · 情感+星级+方面',
  blurb: '电商评论打标：情绪、折算星级、针对哪个方面、是否要求退款。',
  instructions: `你在给电商评论打标，结果直接进商家看板，所以要贴着评论原文判断。
sentiment：整条评论的情绪，反讽按负面算。
stars：折算成用户会给的 1–5 星，5 星是全满意。
aspect：评论主要夸或骂的对象；没有明显对象用 none。
refund_intent：评论里明确要求退款、退货、换货或赔偿时为 true，只是抱怨不算。`,
  schema: {
    sentiment: e(['非常负面','负面','中性','正面','非常正面'], '整条评论的情绪。'),
    stars: int(1, 5, 1, '折算成 1–5 星。'),
    aspect: e(['质量','物流','包装','客服','价格','none'], '评论主要针对的方面。'),
    refund_intent: b('评论里是否明确要求退款、退货或赔偿。'),
  },
  context: '鞋子颜值确实高，但穿了三天鞋底就开胶了，客服还说是我们自己穿坏的，这种质量也敢卖 399？要求退货退款。',
};
