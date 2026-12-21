# Which numerical differences change the exported text?

Local follow-up, December 22, 2026. Use voidray only, the M1 Pro,
Node 24.18.0, ONNX Runtime 1.27.0, one thread for native Node and
one for WebAssembly. This is an accuracy test under shared load.
The [two-machine study](edition2/README.md) selected four adapters
because we knew they disagreed. Here use all ten Edition 1 models
that have a self-contained ONNX file. The runtime wrapper loads one
buffer and does not resolve Privacy Filter's external data file.

Use the 540 Edition 1 examples outside the diagnostic 60, in original
order. We already know the historical aggregates, and some templates
repeat. Do not treat this as new independent evaluation. Keep engine
`4deccdd`, model files, decoder, original thresholds and inputs fixed.
Use native then WebAssembly and fresh sessions in reverse order.
Require identical input tensor bytes, output dimensions and repeat
hashes per backend. Record failures separately. Do not pool models.

For each adapter, count documents with differences at the logit,
accepted typed range, final typed range, and scrubbed text stages.
Primary endpoint is changed exported text. Split paired mentions by
full, partial and whole coverage in each backend, using Edition 1
UTF-16 units. Count losses and recoveries in the native to WebAssembly
direction separately. Neither side is ground truth. Count changed
coverage even if both scores still say partial. How often do final
masks differ on a **mention** whose proposed coverage was identical?
How often does the engine remove a proposed difference? Preserve the
distinction between the same local mask and the same proposal stream.
Check for changed exports on documents with unchanged coverage totals,
and for identical totals concealing opposing changes. State which
runtime pair was actually run. No speed or GPU claim follows.
