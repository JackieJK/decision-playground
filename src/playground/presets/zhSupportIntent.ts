// 中文客服工单 · 意图+情绪+紧急度
import type { Preset } from './common'
import { e, b, int } from './common'

export const zhSupportIntent: Preset = {
  id: 'zh-support-intent', name: '中文客服工单 · 意图+情绪+紧急度',
  blurb: '中文客服最常用的分拣：一次判意图、情绪、紧急度和要不要转人工。',
  instructions: `你是中文客服工单的第一道分拣，只看用户这条消息本身，不臆测后台数据。
intent：用户真正要的处理。refund 退款退货，logistics 物流与发货，invoice 发票与报销，account 账号与登录，product 商品咨询（规格、库存、适配），payment 支付与扣款异常，complaint 投诉与服务态度，other 其他。
sentiment：只按字面情绪判断；威胁投诉、曝光或维权算 negative。
urgency 1–4：1 可以等，2 本周内回复，3 今天必须回，4 已经造成资金损失或正在持续扣费。
needs_human：涉及金额争议、法律或监管威胁、人身安全时为 true。`,
  schema: {
    intent: e(['refund','logistics','invoice','account','product','payment','complaint','other'], '用户诉求对应的处理队列。'),
    sentiment: e(['positive','neutral','negative'], '用户这条消息的情绪。'),
    urgency: int(1, 4, 1, '紧急度：1 可以等，4 立即处理。'),
    needs_human: b('是否需要人工客服立即介入。'),
  },
  context: '我上周买的跑鞋到现在还没发货，页面显示已付款。打客服电话一直是机器人，再没人处理我就去 12315 投诉，顺便申请退款。',
};
