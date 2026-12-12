<p align="center">
  <img src="web/assets/logo.svg" alt="栖云" width="80">
</p>

<h1 align="center">栖云 · Perch</h1>

<p align="center">从一条指令开始，到亲自确认结果。<br>本地 AI 工作台 · v1.4.0</p>

<img src="web/assets/horizon.svg" width="100%" alt="暮色中，飞鸟掠过群山与湖面。">

栖云把任务、文件、模型用量和人工确认放在同一个工作台。你可以在任务执行时查看进展，收到答复后逐项核对，再选择继续补充或确认完成。

## 先体验一轮任务

用 Python 3.11 或更高版本，在项目根目录生成本地演示。

```sh
python tools/build_demo.py --out site
```

双击 `site/Perch.html`，选择「页面验收」「整理文件」或「任务简报」，编辑示例后发送。回放结束时点击「确认完成」，可在侧栏查看状态变化。演示使用本地样例数据，无需模型密钥和 Docker。请勿在演示页填写真实凭据。

## 工作台

| 功能 | 用途 |
| --- | --- |
| 任务会话 | 按目录管理、搜索、重命名与归档 |
| 工作空间 | 预览文件，核对任务产物 |
| 每轮步数 | 发送前选择主模型调用上限，默认 20 步 |
| 结果确认 | 分开记录等待人工操作、达到上限、待确认和已完成 |
| 模型用量 | 按会话累计用量，标注供应商未上报的调用 |
| 版本与环境 | 检查当前版本和组件状态，查看更新记录 |

## 版本与部署

- 本分支使用 `perch` 作为 Compose 项目名，三个服务的容器名为 `perch-web`、`perch-gateway`、`perch-sandbox`。默认控制台地址为 `127.0.0.1:10000`。
- 旧的 `JINGHONG_*`、`WORKBENCH_*` 配置键和数据目录结构保留。切换版本前请备份原有数据。不同版本请使用各自的数据目录和端口，勿同时挂载同一个可写数据库。
- 首次访问正式控制台需设置管理员密码。当前版本面向单管理员环境，工作空间由多个会话共享。
- 仓库版本号代表本分支的源码版本。应用内的版本检查只识别已发布的 GitHub Release。
- 浏览器和自动化功能仅限自有系统或得到明确授权的测试环境。请核对操作范围，并妥善保管凭据与日志。

## 验证

在安装了 Web 服务依赖的环境中运行以下回归检查。静态演示测试使用 Node.js 18 或更新版本。

```sh
python -m unittest discover -s tests -v
node --test tests/demo_review.test.cjs
docker compose config --quiet
```

[更新记录](CHANGELOG.md) · [任务状态与用量设计](docs/upgrade-v1.3.md) · [许可证](LICENSE)

## 来源与致谢

本项目由 [DcP1ace](https://github.com/DcP1ace) 维护，基于 [JamesZhaoY/jinghong](https://github.com/JamesZhaoY/jinghong) v1.2.5 开发，保留 GitHub Fork 关系及原始 MIT 许可声明。上游的 [原版说明](https://github.com/JamesZhaoY/jinghong/blob/v1.2.5/README.md) 记录了最初版本的设计。栖云分支的任务确认、用量恢复、视觉设计和离线演示改动见本仓库的提交记录。
