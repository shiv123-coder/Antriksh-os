import logging
import sys

logging.getLogger('spaces').setLevel(logging.ERROR)
logging.getLogger('gradio').setLevel(logging.ERROR)

from app.main import app as fastapi_app
import spaces
from spaces import zero
import uvicorn
import gradio as gr

@spaces.GPU
def dummy_gpu():
    pass

demo = gr.Interface(fn=dummy_gpu, inputs='text', outputs='text')

# Define app globally so HF's AST parser finds it!
app = gr.mount_gradio_app(fastapi_app, demo, path='/gradio')

zero.startup()
