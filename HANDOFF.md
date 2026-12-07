# CTS Lesson 05 · MMM 交接卡

## 入口与版本

2026-12-06 v3.2。打开 http://127.0.0.1:8155/?v=3.2 。服务停了就在本目录运行 `python -X utf8 serve.py 8155`，或双击 `start-local.cmd`。本轮看 `evidence/v3.2/REVIEW.md`。

## 算法与完整路径

- 基础算法遵循 Jackson 等（1990）中位秩切分和均值连枝。原站工具采用最近片段的自底向上贪心合并。交替轴用于按两个方向压缩范围，同父节点等长对应等人数。时序示意和实际几何树分别标注。
- 讲解内可拖点、比较极值路径、试等 x 与奇数点、完成两层连枝。三题各有独立画布，预测题的自动计时仍走播放器原状态机。
- 主实验以固定初始和变更后布局为输入。账本提供四组原始测量，学生判断淘汰原因、两棵 x 起始树的层增量与跨组点，再求一个满足 38/2.5 双预算的局部 P 修复。v3.1 可在绿框内点击或拖动 P，也可直接输入坐标。下载的 JSON 附分层边长与诊断。v3.2 补 Lab 操作提示和独立课后练习，题目在 js/practice.mjs。

## 真源与复验

- `authoring/lesson-design.json` 是旁白、场景动作和评分设计的来源。`authoring/lecture-case.json` 与 `authoring/lab-case.json` 定义算例；`js/model.mjs` 负责几何与判分；`js/stage.mjs`、`js/quiz-stage.mjs`、`js/lab.mjs` 管画面和实验。
- `python -X utf8 build_audio.py` 用已有 Edge TTS 音色生成音轨。交付已有原始片段与实测词边界，离线复建加 `--offline`，需要 FFmpeg。原始时长和每句末尾声能由 `audio_checks.py` 校验。中文按幕录，英文逐句录、插入 280 ms 静音。同步产物是 `authoring/timing-*.json`、`js/data-*.mjs` 与 `media/`。
- `node verify-model.mjs`、`python -B -X utf8 verify-media.py`、`python -B -X utf8 verify-browser.py`。可给后者加 `--url http://127.0.0.1:8155/?v=3.2` 测已发布实例。浏览器测试需要 Chrome 与 `websocket-client`。四阶段结构验收走 `lesson_flow.py check`。
- 待真人试听、真机触控、其它浏览器和真实课堂试用。


