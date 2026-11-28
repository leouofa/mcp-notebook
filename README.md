# SETUP
python3 -m venv venv
source venv/bin/activate
pip install jupyterlab
pip install jupyter-mcp-server jupyter-collaboration jupyter-mcp-tools ipykernel
jupyter lab --port 8888 --IdentityProvider.token MY_TOKEN