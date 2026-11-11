# detection-service/inference/onnx_runner.py
import numpy as np
from onnxruntime import InferenceSession

def run_inference(session: InferenceSession, input_tensor: np.ndarray) -> float:
    input_name = session.get_inputs()[0].name
    output = session.run(None, {input_name: input_tensor})
    # Assumes output is a single sigmoid score for "fake" probability
    return float(output[0][0])