# Greenstep contributor guidance

Greenstep is an independent TypeScript reimagining of Greenfoot, intended to teach students the original concepts in a browser.

- Before implementing a feature, read the relevant [official Greenfoot tutorial](https://www.greenfoot.org/doc) and inspect the corresponding source and UI in [Daniel's historical Greenfoot mirror](https://github.com/danlangford/greenfoot-mirror). Understand how Greenfoot teaches and implements it before choosing a browser adaptation. Record any intentional difference in the change description.
- Preserve the teaching goal and familiar World/Actor lifecycle. Adapt interactions for touch, keyboard and modern browser APIs when it makes the lesson easier; don't blindly reproduce desktop menus or internals.
- Keep core simulation, lessons and website separate. Prefer clear TypeScript, full braces, descriptive names, and explicit steps a beginner can read. Avoid unnecessary dependencies, bells and whistles or grading heuristics.
- Keep the experience client-only and offline-first. No account, backend, CDN, or microphone access without an explicit recording action. Keep saved code and assets on-device; preserve older projects.
- Independently author code and assets unless reuse is warranted and the applicable license is verified. Do not modify the mirror. Test the lesson through the actual browser UI, including touch or offline behavior where relevant, before deploying.

For example, original [tutorial 4](https://www.greenfoot.org/doc/tut-4) and the mirror's `greenfoot/src/greenfoot/gui/soundrecorder/SoundRecorderControls.java` display the waveform, highlight a dragged selection, preview it, then trim and save. Greenstep uses the same visible waveform and selection with numeric start/end fields for keyboard and touch accessibility. Preview/save works on the selected interval, without destructively trimming the source recording.
