"""Keras EfficientNet-B4 video architecture + custom objects for model.keras loading."""

from __future__ import annotations

CUSTOM_OBJECTS: dict = {}


def build_model():
    import tensorflow as tf

    base = tf.keras.applications.EfficientNetB4(
        include_top=False,
        weights=None,
        input_shape=(256, 256, 3),
        pooling="avg",
    )

    def strip_preproc(layer):
        if layer.name in ("rescaling", "normalization"):
            return tf.keras.layers.Identity(name=layer.name)
        return layer.__class__.from_config(layer.get_config())

    backbone = tf.keras.models.clone_model(base, clone_function=strip_preproc)
    x = backbone.output
    logits = tf.keras.layers.Dense(2, name="fc")(x)
    probs = tf.keras.layers.Activation("softmax", name="probs")(logits)
    fake_prob = tf.keras.layers.Dense(1, use_bias=False, name="fake_prob_select")(probs)
    frame_model = tf.keras.Model(inputs=backbone.input, outputs=fake_prob, name="effnet_b4_frame")
    return frame_model
