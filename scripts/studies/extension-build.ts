/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

// Instrument a separate worker in a disposable desktop build. Keep the
// paired entities on the same cache entry and never run ONNX a second time.
const target = process.argv[2];
assert(target && /^[a-z0-9-]+$/.test(target));
const outDir = resolve(".benchmark", target, "desktop/dist");
assert(existsSync(outDir + "/index.html"));
const modified = new Set<string>();
const replace = (text: string, needle: string, next: string) => {
  assert.equal(text.split(needle).length, 2, needle);
  return text.replace(needle, () => next);
};
const instrument = (code: string, id: string) => {
  if (id.endsWith("/core/detect/semantic/gliner/runtime.ts")) {
    modified.add("decoder");
    code = replace(
      code,
      "this.processor = new SpanProcessor",
      "this.studyTokenizer = tokenizer; this.processor = new SpanProcessor",
    );
    code = replace(code, "return this.decoder.decode({", "const options = {");
    code = replace(
      code,
      "flatNer: true,\n    });",
      `flatNer:true };
   const rows=processorBatch.batchTokens[0];
   const kept=rows.flatMap((w,i)=>this.studyTokenizer.encode(w).length?[i]:[]);
   const map=(offsets)=>[kept.map(i=>offsets[0][i])];
   const raw=this.decoder.decode(options);
   const aligned=kept.length===rows.length?raw:this.decoder.decode({...options,
     charStartOffsets:map(options.charStartOffsets),charEndOffsets:map(options.charEndOffsets)});
   raw.aligned=aligned[0];
   return raw;`,
    );
    code = replace(
      code,
      "return (rawSpans[0] ?? []).map((span: RawSpan) => ({",
      "const toEntity=(span:RawSpan)=>({",
    );
    return replace(
      code,
      "score: span[4],\n    }));",
      `score:span[4]});
   const entries=rawSpans[0].map(toEntity);
   entries.aligned=rawSpans.aligned.map(toEntity);
   return entries;`,
    );
  }
  if (id.endsWith("/core/detect/semantic/detect.ts")) {
    modified.add("windows");
    code = replace(
      code,
      "{ cache, onWindow }: SemanticRun",
      "{ cache, onWindow, aligned }: SemanticRun",
    );
    code = replace(
      code,
      "if (!entities) {",
      "if (!entities) { if(aligned) throw Error('Missing paired cache entry');",
    );
    return replace(code, "of entities) {", "of (aligned ? entities.aligned : entities)) {");
  }
  if (id.endsWith("/worker/glinerBackend.ts")) {
    modified.add("backend");
    return replace(
      code,
      `detect: (input, config, onWindow) =>
      detectSemantic(input, config.detectors, gliner, config.semantic.threshold, {
        cache,
        onWindow,
      }),`,
      `detect: async(input,config,onWindow)=>{
       const args=[input,config.detectors,gliner,config.semantic.threshold];
       const entries=await detectSemantic(...args,{cache,onWindow});
       entries.aligned=await detectSemantic(...args,{cache,aligned:true});
       return entries;
      },`,
    );
  }
  if (id.endsWith("/core/engine.ts")) {
    modified.add("resolver");
    return (
      'import {extendKnown} from "../../scripts/studies/boundary-policy.ts";\n' +
      replace(
        code,
        "return applySelections(input, lists, context.config.redact);",
        "return extendKnown(input,applySelections(input,lists,context.config.redact),predictions.aligned ?? []);",
      )
    );
  }
};
await build({
  configFile: false,
  mode: "desktop",
  publicDir: false,
  plugins: [{ name: "study-extension", enforce: "pre", transform: instrument }],
  build: {
    outDir,
    emptyOutDir: false,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: resolve("src/worker/detect.worker.ts"),
      output: { entryFileNames: "assets/extension.worker.js" },
    },
  },
});
assert.equal(modified.size, 4);
