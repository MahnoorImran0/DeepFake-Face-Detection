"""Keras CNN-LSTM architecture + custom objects for model.keras loading."""

from __future__ import annotations

CUSTOM_OBJECTS: dict = {}


def build_model():
    from tensorflow.keras.applications import InceptionV3
    from tensorflow.keras.layers import (
        Bidirectional,
        Dense,
        Dropout,
        GlobalAveragePooling2D,
        Input,
        LSTM,
        TimeDistributed,
    )
    from tensorflow.keras.models import Sequential

    inception = InceptionV3(
        include_top=False,
        weights=None,
        input_shape=(224, 224, 3),
    )

    model = Sequential(
        [
            Input(shape=(30, 224, 224, 3), name="input_layer_2"),
            TimeDistributed(inception, name="time_distributed"),
            TimeDistributed(GlobalAveragePooling2D(), name="time_distributed_1"),
            Bidirectional(LSTM(128, return_sequences=False), name="bidirectional"),
            Dropout(0.5, name="dropout"),
            Dense(64, activation="relu", name="dense"),
            Dropout(0.5, name="dropout_1"),
            Dense(1, activation="sigmoid", name="dense_1"),
        ]
    )
    return model
