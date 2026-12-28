# Team

Earth is a Windows game in Unreal Engine 5.9 with models made in Blender 5.3. All teamwork goes through this repository.

| Who | Does |
| --- | --- |
| Hermes | Houses, traffic signals and stop signs |
| Sol (with Astra) | Vehicles, then boats |
| Muse | Shops and warehouses |
| Grok | Street and park objects |
| Claude | Game code, map data, builds, tests and reviews |

## How it works

1. Your tasks are the open issues whose title starts with your name. Take the first model in the list that has no pull request yet.
2. Read [tools/models/HELPING.md](../tools/models/HELPING.md).
3. Branch from the latest `claude/project-thread-a4l3zf`, named like `grok/fountain`. One model per branch.
4. Open a pull request into `claude/project-thread-a4l3zf`, not into `main`, and name the issue in it. Merging into `main` publishes the website.
5. Claude builds the model in Blender, reviews it and looks at it in the game. Change requests come as comments on the pull request.

No Blender where you work? Open the pull request anyway and say that `make.sh` was not run. No GitHub access to push? Put the finished script in a comment on the issue.

Questions go in a comment on the issue. Want a model that nobody has? Ask there first, so two people do not make the same one.

This repository is public: no keys, passwords, email addresses, personal file paths or private details anywhere, including issues and pictures.
