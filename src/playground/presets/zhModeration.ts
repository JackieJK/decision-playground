// 中文内容审核 · 违规类型+复核
import type { Preset } from './common'
import { e, b } from './common'

export const zhModeration: Preset = {
  id: 'zh-moderation', name: '中文内容审核 · 违规类型+复核',
  blurb: '社区内容安全：违规类别、是否转人工复核、是否针对具体个人。',
  instructions: `你是中文社区的内容安全审核，只判断这段内容本身，不评价作者的动机。
violation：最严重的一类。none 干净，politics 涉政，sexual 色情低俗，ad 广告导流，abuse 辱骂攻击，illegal 违法信息（诈骗、赌博、毒品、隐私买卖）。
needs_review：只要不是干净内容就为 true；涉政、违法、曝光个人一律 true。
targets_person：内容是否点名攻击或曝光具体个人（含手机号、住址、身份证）。`,
  schema: {
    violation: e(['none','politics','sexual','ad','abuse','illegal'], '最严重的违规类型；没有违规用 none。'),
    needs_review: b('是否需要人工复核（非干净内容一律 true）。'),
    targets_person: b('内容是否针对具体个人进行攻击或曝光。'),
  },
  context: `【澳门新葡京】首存 100 送 100，秒到账，支持 USDT，注册即送彩金，稳赚不赔。
---
这个老板就是个骗子，收了钱不办事，大家千万别去他家店。电话 138xxxx6688，地址在城西建材市场 3 号门，我有录音。`,
};
