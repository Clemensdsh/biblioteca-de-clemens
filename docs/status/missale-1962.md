# 弥撒规程（/missale-1962/）

更新：2026-12-29。模式一（弥撒常规 Ordo Missae 双栏对照）已上线；第二阶段待做。

## 是什么

左栏 Divinum Officium 1962 拉丁弥撒常规，右栏 1948《周年瞻礼经·彌撒規程》（上海土山湾）。按“礼仪节点块”布局，不做逐句对齐。礼仪馆与瞻礼单 1962 行的按钮名为“弥撒规程”。

## 代码与数据

- 数据：`resources/missale1962/{ordo-zh-1948,common-prayers-zh,anchor-map}.json` → `node scripts/missale1962/build-ordo.mjs`（读 `Q:\GithubSRC\divinum-officium\web\www\missa\Latin\Ordo\`，可用 `--do-root=` 指定）→ `public/data/missale1962/ordo.json`。
- 以 `ordo-zh-1948.json` 为中文底本，不用站内旧《彌撒規程》markdown（有漏录）。`annual-feasts` 暂未改。
- 数据层 `features/missale1962/`（`schema.ts`、纯函数 `state.ts`、测试）；响应式封装 `composables/useMissale1962.ts`；组件 `components/missale1962/`；页面 `pages/missale-1962/index.vue`。
- `anchor-map.json` 的行号已按内容核对修正过（j14、j17、j18、z01、inc-02、inc-03、j10）；改拉丁分节要同步改它，测试有边界断言。
- 弥撒形式 low / high / requiem；高礼福音礼仪（副祭祝福在 `inc-02`，致候与福音位在 `j10`）。

## 待办

1. 第二阶段：当日 1962 专有经文，填 `properSlot` 插槽（Introitus、Oratio、Lectio、Graduale、Evangelium、Offertorium、Secreta、Prefatio、Communicantes、HancIgitur、Communio、Postcommunio）。颂谢词现暂用通用式（亡者弥撒用亡者式）。
2. 右栏切换：北平遣使会《善與彌撒規式》、《周年瞻礼经》、利类思《彌撒經典》（挂接点见 `ordo.json` 的 `meta.extensionSlots`）。
3. 手机 390 宽、暗色、打印未目视检查。
4. 通用 *Communicantes* 常用式是按 1962 正典补的，DO 此处只有钩子。
5. 洒圣水礼的复活期（Vidi aquam）与光荣颂、信经目前是手动开关，未按当日礼历自动。
