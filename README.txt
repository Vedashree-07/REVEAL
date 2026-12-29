REVEAL Pause 1.6 for desktop Chrome

Disable older REVEAL extensions. Extract the ZIP, open chrome://extensions,
enable Developer mode and use Load unpacked to select Reveal16. Refresh YouTube.
For a synthetic test open Details > Extension options.

On a recorded www.youtube.com lecture click Reveal in the player controls.
The video pauses. The original frame stays on screen while the player seeks
to nearby buffered moments, so the progress indicator may briefly move.
Wait for the result. Hold R to compare. Click Reveal again to resume, even
during processing. Playback and frame analysis happen locally.

Best on a fixed camera with an unchanged board visible around the obstruction.
Only available pixels can be recovered. A moving camera, new handwriting,
missed masks or changing light can cause stale writing or artifacts. Check
the original before relying on the result. If the video blocks pixel access
or there are no useful buffered frames, resume and try another moment.
Live streams and ads are unsupported. No live YouTube accuracy guarantee.

Version 1.5 uses the multiclass person model first, checks stable board
edges, compensates for small camera translations and checks the composite
for residual person detections. If these checks fail, the original stays
visible. A zoom or cut can prevent reconstruction. Model inference on CPU
can take several seconds. Nearby frames may show earlier or later writing.
The result is a composite, not proof of the exact hidden writing.

1.6 starts loading the local model when playback begins and keeps it in
memory while the player is attached. It ranks buffered views by visible
change within the presenter mask. Analysis stops after a replacement passes
the same coverage and residual checks. This can change the source frame
and leave fewer analyzed views available for Shift-drag. The player still
seeks while paused. Difficult scenes can take longer.
