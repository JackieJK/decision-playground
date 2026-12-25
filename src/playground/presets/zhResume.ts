// 中文简历初筛 · 匹配度+硬性缺失
import type { Preset } from './common'
import { e, b } from './common'

export const zhResume: Preset = {
  id: 'zh-resume', name: '中文简历初筛 · 匹配度+硬性缺失',
  blurb: '招聘初筛：硬性条件是否齐、匹配档位、主要短板、是否接受远程。',
  instructions: `你是招聘初筛，给定职位要求和一份简历，判断是否进入下一轮。
must_have_missing：职位里的硬性条件（学历、年限、必须掌握的技能、地点）任意一条不满足时为 true。
match：strong 直接约面，interview 需要一轮沟通，pipeline 放人才库，reject 直接拒。
years_bucket：从简历文本推断的工作年限档位，实习不算。
remote_ok：候选人是否明确接受远程，或所在城市就是职位所在城市。
match 的规则：must_have_missing 为 true 时最高只能是 pipeline；硬性条件全部满足时为 strong；其余为 interview。`,
  schema: {
    must_have_missing: b('是否有任意一条硬性条件不满足。'),
    match: e(['strong','interview','pipeline','reject'], '是否进入下一轮及档位。'),
    years_bucket: e(['应届','1-3年','3-5年','5-10年','10年以上'], '推断的工作年限档位。'),
    remote_ok: b('候选人是否接受远程或已在职位城市。'),
  },
  context: `职位：资深后端工程师（Go / 支付系统），5 年以上，本科及以上，Base 上海，可远程。

简历：
张伟，男，2018 年本科毕业（计算机），8 年后端经验：2018–2021 在某城商行做 Java 支付网关，2021 至今在一家跨境电商做 Go 后端，负责清结算，QPS 峰值 8k，带 3 人小组。现居上海，可远程，期望 45–55k。`,
};
