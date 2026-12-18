# ChatGPT + GitHub + Google Colab Workbench

This repository now includes a reusable Colab notebook at [`notebooks/ChatGPT_Project_Workbench.ipynb`](notebooks/ChatGPT_Project_Workbench.ipynb).

## What each service does

- **ChatGPT + GitHub connection:** ChatGPT can inspect and edit repository files using the GitHub connection.
- **GitHub Actions:** Runs the repository's configured automated checks when workflow trigger conditions match. This is the automatic execution layer; it does not require a Colab session to stay open.
- **Google Colab:** Provides an interactive Python runtime for experiments, manual checks, and notebook-based work. The notebook pulls the latest public repository commit when you run its first cell.

## Start from Android

1. Open the [Colab workbench notebook](https://colab.research.google.com/github/Mohamedharriszz/operational-genius/blob/main/notebooks/ChatGPT_Project_Workbench.ipynb).
2. Sign in to Google if prompted and choose **Connect** to start a free runtime.
3. Run the first cell to clone or update the repository.
4. Run the backend/frontend check cells you need. Frontend dependency installation/build can take several minutes.

## Honest automation boundary

The GitHub integration can edit files, but it does not itself execute Python. GitHub Actions executes the configured CI checks automatically. ChatGPT cannot currently be assumed to control a live Colab runtime or click its Run buttons. To test the latest ChatGPT changes in Colab, reopen the notebook and run its pull cell.

## Secrets and production safety

- The basic notebook uses the public repository and requires no credentials.
- Do not paste API keys, OAuth secrets, passwords, or database URLs into notebook cells or chat.
- If a future test needs credentials, store them in Colab Secrets or the relevant platform's secret manager and read them without printing them.
- The notebook does not push commits, deploy production, or perform real-world carrier actions.
- Keep production deployment and any external operational action behind explicit human review.

## Reuse for other projects

For another public GitHub project, copy the notebook and change `REPO_URL` and `PROJECT_DIR` in its first code cell. Adjust the test commands to match that project's documented setup.
