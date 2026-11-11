import tensorflow as tf
from tensorflow.keras.applications import InceptionV3
from tensorflow.keras.layers import (
    Input,
    TimeDistributed,
    GlobalAveragePooling2D,
    Bidirectional,
    LSTM,
    Dropout,
    Dense,
)
from tensorflow.keras.models import Model


def build_model():
    inputs = Input(shape=(30, 224, 224, 3))

    base_model = InceptionV3(
        include_top=False,
        weights=None,
        input_shape=(224, 224, 3),
    )

    x = TimeDistributed(base_model)(inputs)
    x = TimeDistributed(GlobalAveragePooling2D())(x)

    x = Bidirectional(LSTM(128))(x)

    x = Dropout(0.6)(x)
    x = Dense(64, activation="relu")(x)
    x = Dropout(0.4)(x)
    outputs = Dense(1, activation="sigmoid")(x)

    return Model(inputs, outputs)


model = build_model()

import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

model.load_weights(
    os.path.join(BASE_DIR, "model.keras", "model.weights.h5")
)

print("DeepFake model loaded successfully")