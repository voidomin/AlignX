(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var e=function(){let e=globalThis.location?.origin;return e&&e!==`null`?e:`http://127.0.0.1:8000`}();async function t(e,t){try{let t=(await e.json())?.detail;if(typeof t==`string`&&t.trim())return t;if(Array.isArray(t)&&t.length>0)return t.map(e=>typeof e==`string`?e:e?.msg||JSON.stringify(e)).join(`; `)}catch{}return`${t} (${e.status})`}async function n(e,n,r){let i=await fetch(e,n);if(!i.ok)throw Error(await t(i,r));return i.json()}var r=null;function i(e){r=e}function a(e={}){return r?{...e,"X-API-Key":r}:e}function o(t,n){let r=new URL(t,e);if(n)for(let[e,t]of Object.entries(n))t!=null&&r.searchParams.set(e,t);return r.toString()}function s(e){if(!r)return e;let t=new URL(e);return t.searchParams.set(`api_key`,r),t.toString()}var c=/^\d[A-Z0-9]{3}$/,l=/^AF-[A-Z0-9]+-F\d+(-V\d+)?$/,u=/^SM-[A-Z0-9]+$/,d=/^ESM-MGYP\d+$/,f=/^UPLOAD-[A-F0-9]{8}$/,p=/^PRED-[A-F0-9]{8}$/;function m(e){let t=(e||``).trim().toUpperCase();return c.test(t)||l.test(t)||u.test(t)||d.test(t)||f.test(t)||p.test(t)}var h=/^[A-Za-z0-9_-]+$/;function g(e,t){if(typeof e!=`string`||!h.test(e))throw Error(`Invalid ${t}: ${JSON.stringify(e)}`);return e}function _(e,t){if(!m(e))throw Error(`Invalid ${t}: ${JSON.stringify(e)}`);return(e||``).trim().toUpperCase()}async function v(){return n(o(`/health`),{priority:`low`},`Health check failed`)}async function y(e){return n(o(`/api/suggest`,{q:e}),{headers:a()},`Suggestions fetch failed`)}async function b(e,t=8){return n(o(`/api/search-text`,{q:e,limit:t}),{headers:a()},`Plain-English search failed`)}async function x(e){return n(o(`/api/chains`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify({pdb_ids:e})},`Chains fetch failed`)}async function S(e,t){return e=_(e,`referencePdbId`),n(o(`/api/screen`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify({reference_pdb_id:e,target_pdb_ids:t})},`Structure screen failed`)}async function C(e){let t=new FormData;return t.append(`file`,e),n(o(`/api/upload`),{method:`POST`,headers:a(),body:t},`Upload failed`)}async function w(e){return n(o(`/api/fold-sequence`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify({sequence:e})},`Structure prediction failed`)}async function T(e,t,r,i){return n(o(`/api/jobs/align`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify({pdb_ids:e,chain_selection:t,remove_water:r,remove_heteroatoms:i})},`Alignment submission failed`)}async function E(e){return e=g(e,`jobId`),n(o(`/api/jobs/${e}`),{headers:a()},`Job status fetch failed`)}async function D(e,{intervalMs:t=1500,onTick:n=null}={}){for(;;){let r=await E(e);if(n&&n(r),r.status===`completed`||r.status===`failed`)return r;await new Promise(e=>setTimeout(e,t))}}async function ee(e,t){let r={sequences:e};return t&&(r.webhook_url=t),n(o(`/api/jobs/clustalo`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify(r)},`Clustal Omega submission failed`)}async function te(e,t){let r={sequence:e};return t&&(r.webhook_url=t),n(o(`/api/jobs/conservation`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify(r)},`Conservation search submission failed`)}async function ne(e,t,r,i,s,c,l){e=_(e,`pdbId`),t=g(t,`chain`);let u={pdb_id:e,chain:t,resi:r,mutant:i};return s&&(u.webhook_url=s),c&&(u.run_id=g(c,`runId`)),l&&(u.session_id=g(l,`sessionId`)),n(o(`/api/jobs/ddg-stability`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify(u)},`Stability prediction submission failed`)}async function re(e,t,r,i){e=_(e,`pdbId`);let s={pdb_id:e};return t&&(s.run_id=g(t,`runId`)),r&&(s.session_id=g(r,`sessionId`)),i&&(s.webhook_url=i),n(o(`/api/jobs/pocket-detection`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify(s)},`Pocket detection submission failed`)}async function ie(e,t,r,i,s){e=_(e,`pdbId`);let c={pdb_id:e};return t&&(c.chain=g(t,`chain`)),r&&(c.run_id=g(r,`runId`)),i&&(c.session_id=g(i,`sessionId`)),s&&(c.webhook_url=s),n(o(`/api/jobs/sequence-annotation`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify(c)},`Sequence annotation submission failed`)}async function ae(e,t,r){e=_(e,`pdbId`);let i={pdb_id:e};return t&&t.length>0&&(i.databases=t),r&&(i.webhook_url=r),n(o(`/api/jobs/discover`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify(i)},`Discovery submission failed`)}async function oe(e,t){return n(o(`/api/clusters`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify({rmsd_df:e,threshold:t})},`Clusters fetch failed`)}async function se(e){return n(o(`/api/comparison/runs`,e?{exclude_run_id:g(e,`excludeRunId`)}:void 0),{headers:a()},`Comparison runs fetch failed`)}async function ce(e,t){return e=g(e,`currentRunId`),t=g(t,`targetRunId`),n(o(`/api/comparison`,{current_run_id:e,target_run_id:t}),{headers:a()},`Comparison fetch failed`)}async function O(e,t,r=!t){e=_(e,`pdbId`);let i={pdb_id:e};return t&&(i.run_id=g(t,`runId`)),r&&(i.ensure_downloaded=`true`),n(o(`/api/ligands`,i),{headers:a()},`Ligands fetch failed`)}async function le(e){return e=g(e,`ligandCode`),n(o(`/api/ligand-info`,{ligand_code:e}),{headers:a()},`Ligand info fetch failed`)}async function ue(e){return e=g(e,`ligandCode`),n(o(`/api/ligand-pharmacology`,{ligand_code:e}),{headers:a()},`Ligand pharmacology fetch failed`)}async function de(e,t,r=!t){e=_(e,`pdbId`);let i={pdb_id:e};return t&&(i.run_id=g(t,`runId`)),r&&(i.ensure_downloaded=`true`),n(o(`/api/pockets`,i),{headers:a()},`Pocket detection failed`)}async function et(e,t,r,i=!r){e=_(e,`pdbId`),t=g(t,`ligandId`);let s={pdb_id:e,ligand_id:t};return r&&(s.run_id=g(r,`runId`)),i&&(s.ensure_downloaded=`true`),n(o(`/api/interactions`,s),{headers:a()},`Interactions fetch failed`)}async function tt(){return n(o(`/api/memory`),{headers:a(),priority:`low`},`Memory stats fetch failed`)}async function nt(){return n(o(`/api/memory/clear`),{method:`POST`,headers:a()},`Clear memory execution failed`)}async function rt(e){return e=g(e,`runId`),n(o(`/api/runs/${e}`),{headers:a()},`Run fetch failed`)}function it(e){e=g(e,`runId`);let t=new URL(window.location.origin);return t.searchParams.set(`shared_run`,e),s(t.toString())}async function at(e=20,t=0){return n(o(`/api/history`,{limit:e,offset:t}),{headers:a()},`History fetch failed`)}async function ot(e){return e=g(e,`runId`),n(o(`/api/history/${e}`),{method:`DELETE`,headers:a()},`Failed to delete run`)}async function st(e,{notes:t,tags:r}={}){return e=g(e,`runId`),n(o(`/api/history/${e}/notes`),{method:`PUT`,headers:{...a(),"Content-Type":`application/json`},body:JSON.stringify({notes:t??null,tags:r??null})},`Failed to update run notes`)}async function ct(){return n(o(`/api/history`),{method:`DELETE`,headers:a()},`Failed to clear history`)}async function lt(){return n(o(`/api/stats`),{headers:a()},`Stats fetch failed`)}async function k(e,t){e=g(e,`runId`);let r={run_id:e};return t&&(r.motif=t),n(o(`/api/sequence`,r),{headers:a()},`Sequence alignment fetch failed`)}function A(e){return e=g(e,`runId`),s(o(`/results/${e}/alignment.pdb`))}function ut(e){return e=g(e,`runId`),s(o(`/results/${e}/alignment.fasta`))}function dt(e,t,n,r){e=g(e,`runId`),t=_(t,`pdbIdA`),n=_(n,`pdbIdB`);let i={run_id:e,pdb_id_a:t,pdb_id_b:n};return r&&(i.num_frames=r),s(o(`/api/morph`,i))}function en(e,t,n=!1,r=null){e=_(e,`pdbId`);let i={pdb_id:e};return t&&(i.session_id=g(t,`sessionId`)),n&&(i.ensure_downloaded=`true`),r&&(i.run_id=g(r,`runId`)),s(o(`/api/structure-file`,i))}var tn=new Set([`summary`,`insights`,`heatmap`,`tree`,`matrix`]);function nn(e,t){return e=g(e,`runId`),!t||t.length===0?s(o(`/api/report`,{run_id:e})):(t.forEach(e=>{if(!tn.has(e))throw Error(`Invalid report section: ${JSON.stringify(e)}`)}),s(o(`/api/report`,{run_id:e,sections:t.join(`,`)})))}function rn(e){return e=g(e,`runId`),s(o(`/api/notebook`,{run_id:e}))}function an(e){return e=g(e,`runId`),s(o(`/api/notebook/ipynb`,{run_id:e}))}function on(e){return e=g(e,`runId`),s(o(`/api/report/citations`,{run_id:e}))}function sn(e){return e=g(e,`runId`),s(o(`/api/report/rmsd-csv`,{run_id:e}))}function cn(e){return e=g(e,`runId`),s(o(`/api/report/heatmap-png`,{run_id:e}))}function ln(e){return e=g(e,`runId`),s(o(`/api/report/zip`,{run_id:e}))}function un(e){return e=g(e,`runId`),s(o(`/api/report/newick`,{run_id:e}))}function dn(e){return e=g(e,`runId`),s(o(`/api/report/pymol-script`,{run_id:e}))}function er(e){return e=g(e,`runId`),s(o(`/api/report/chimerax-script`,{run_id:e}))}async function tr(e,t){e=_(e,`pdbId`);let r={pdb_id:e};return t&&(r.chain=g(t,`chain`)),n(o(`/api/annotations`,r),{headers:a()},`Annotation fetch failed`)}async function nr(e,t,r,i){return e=_(e,`pdbId`),t=g(t,`chain`),n(o(`/api/mutation-impact`,{pdb_id:e,chain:t,resi:r,mutant:i}),{headers:a()},`Mutation impact fetch failed`)}async function rr(e,t,r){return e=_(e,`pdbId`),t=g(t,`chain`),n(o(`/api/resolve-variant`,{pdb_id:e,chain:t,query:String(r??``).trim()}),{headers:a()},`Variant resolution failed`)}async function ir(e,t){e=_(e,`pdbId`);let r={pdb_id:e};return t&&(r.chain=g(t,`chain`)),n(o(`/api/variant-landscape`,r),{headers:a()},`Variant landscape fetch failed`)}async function ar(e,t){e=_(e,`pdbId`);let r={pdb_id:e};return t&&(r.chain=g(t,`chain`)),n(o(`/api/clinical-landscape`,r),{headers:a()},`Clinical landscape fetch failed`)}async function or(e){return e=_(e,`pdbId`),n(o(`/api/validation`,{pdb_id:e}),{headers:a()},`Validation fetch failed`)}async function sr(e,t){e=_(e,`pdbId`);let r={pdb_id:e};return t&&(r.run_id=g(t,`runId`)),n(o(`/api/qc`,r),{headers:a()},`QC fetch failed`)}async function cr(e){return n(o(`/api/runs/trend`),{method:`POST`,headers:{...a(),"Content-Type":`application/json`},body:JSON.stringify({run_ids:e})},`Run trend fetch failed`)}async function lr(e,t){e=_(e,`pdbId`);let r={pdb_id:e};return t&&(r.chain=g(t,`chain`)),n(o(`/api/mutation-tolerance`,r),{headers:a()},`Mutation tolerance fetch failed`)}async function ur(e,t){e=_(e,`pdbId`);let r={pdb_id:e};return t&&(r.chain=g(t,`chain`)),n(o(`/api/disorder`,r),{headers:a()},`Disorder prediction fetch failed`)}async function dr(e,t,r){e=_(e,`pdbId`);let i={pdb_id:e};return t&&(i.run_id=g(t,`runId`)),r&&(i.session_id=g(r,`sessionId`)),n(o(`/api/flexibility`,i),{headers:a()},`Flexibility prediction fetch failed`)}async function ei(e,t,r){e=_(e,`pdbId`);let i={pdb_id:e};return t&&(i.run_id=g(t,`runId`)),r&&(i.session_id=g(r,`sessionId`)),n(o(`/api/clash-score`,i),{headers:a()},`Clash score fetch failed`)}async function ti(e){return e=_(e,`pdbId`),n(o(`/api/cath`,{pdb_id:e}),{headers:a()},`CATH classification fetch failed`)}async function ni(e){return e=_(e,`pdbId`),n(o(`/api/assembly`,{pdb_id:e}),{headers:a()},`Assembly info fetch failed`)}async function ri(e){return e=_(e,`pdbId`),n(o(`/api/pae`,{pdb_id:e}),{headers:a()},`PAE fetch failed`)}async function ii(e){return e=_(e,`pdbId`),n(o(`/api/pae-domains`,{pdb_id:e}),{headers:a()},`PAE domain segmentation fetch failed`)}async function ai(e,t,r){e=g(e,`runId`),t=g(t,`pdbId`);let i={run_id:e,pdb_id:t};return r!==void 0&&(i.threshold=r),n(o(`/api/contact-map`,i),{headers:a()},`Contact map fetch failed`)}async function oi(e,t,r){return e=g(e,`runId`),t=g(t,`pdbIdA`),r=g(r,`pdbIdB`),n(o(`/api/difference-distance`,{run_id:e,pdb_id_a:t,pdb_id_b:r}),{headers:a()},`Difference-distance fetch failed`)}async function si(e,t,r,i){e=_(e,`pdbId`),t=g(t,`chainA`),r=g(r,`chainB`);let s={pdb_id:e,chain_a:t,chain_b:r};return i&&(s.run_id=g(i,`runId`)),n(o(`/api/interface`,s),{headers:a()},`Interface analysis fetch failed`)}async function ci(){return n(o(`/api/settings`),{headers:a()},`Settings fetch failed`)}async function li(e){return n(o(`/api/settings`),{method:`POST`,headers:a({"Content-Type":`application/json`}),body:JSON.stringify(e)},`Failed to save settings`)}async function ui(){return n(o(`/api/settings/reset`),{method:`POST`,headers:a()},`Failed to reset settings`)}function di(e){return e=g(e,`runId`),s(o(`/api/discover/report`,{run_id:e}))}function ea(e){return e=g(e,`runId`),s(o(`/api/discover/export`,{run_id:e}))}function ta(e){return e=g(e,`runId`),s(o(`/api/discover/citations`,{run_id:e}))}function na(e,t,n){e.addEventListener(`keydown`,r=>{if(![`ArrowLeft`,`ArrowRight`,`Home`,`End`].includes(r.key))return;let i=Array.from(e.querySelectorAll(t)),a=i.indexOf(document.activeElement),o;if(a===-1)return;r.preventDefault(),o=r.key===`ArrowLeft`?(a-1+i.length)%i.length:r.key===`ArrowRight`?(a+1)%i.length:r.key===`Home`?0:i.length-1;let s=i[o];s.focus(),n(s)})}function ra(){let e=document.getElementById(`desktop-download-modal`);e&&e.remove();let t=document.createElement(`div`);t.id=`desktop-download-modal`,t.className=`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-opacity duration-200`,t.innerHTML=`
        <div role="dialog" aria-modal="true" aria-labelledby="desktop-modal-title" class="relative w-full max-w-2xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div class="flex items-start justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
                        <span class="material-symbols-outlined text-[24px]">desktop_windows</span>
                    </div>
                    <div>
                        <h3 id="desktop-modal-title" class="font-headline-sm text-headline-sm font-bold text-primary">StructScope Desktop Edition</h3>
                        <p class="font-body-sm text-body-sm text-secondary">Run unlimited alignments &amp; custom structures with 100% privacy on your own PC.</p>
                    </div>
                </div>
                <button id="close-desktop-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close modal">
                    <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
            </div>

            <!-- Key Benefits Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="p-3 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-1">
                    <span class="material-symbols-outlined text-[20px] text-accent">lock</span>
                    <span class="font-label-sm text-label-sm font-semibold text-primary">100% Private</span>
                    <span class="font-body-sm text-[12px] text-secondary">Your proprietary structures never leave your local computer.</span>
                </div>
                <div class="p-3 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-1">
                    <span class="material-symbols-outlined text-[20px] text-accent">all_inclusive</span>
                    <span class="font-label-sm text-label-sm font-semibold text-primary">Zero Limits</span>
                    <span class="font-body-sm text-[12px] text-secondary">No server timeouts, RAM caps, or protein size restrictions.</span>
                </div>
                <div class="p-3 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-1">
                    <span class="material-symbols-outlined text-[20px] text-accent">speed</span>
                    <span class="font-label-sm text-label-sm font-semibold text-primary">Full Performance</span>
                    <span class="font-body-sm text-[12px] text-secondary">Direct multi-core CPU and native Mustang/Foldseek speed.</span>
                </div>
            </div>

            <!-- Distribution Options -->
            <div class="flex flex-col gap-3">
                <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Choose your local setup:</span>

                <!-- Option 1: Docker -->
                <div class="p-4 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-2">
                    <div class="flex items-center justify-between">
                        <span class="font-label-md text-label-md font-semibold text-primary flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[18px] text-accent">inventory_2</span>
                            Docker Container (Recommended)
                        </span>
                        <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent">Plug &amp; Play</span>
                    </div>
                    <span class="font-body-sm text-body-sm text-secondary">Pre-compiles Mustang binary and all dependencies inside an isolated container:</span>
                    <pre class="bg-surface p-2.5 rounded border border-border-subtle font-mono text-[12px] text-primary overflow-x-auto select-all">docker run -p 8000:8000 alignx</pre>
                </div>

                <!-- Option 2: Local Python Launcher -->
                <div class="p-4 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-2">
                    <div class="flex items-center justify-between">
                        <span class="font-label-md text-label-md font-semibold text-primary flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[18px] text-accent">terminal</span>
                            Python Local Environment
                        </span>
                        <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-surface border border-border text-secondary">Native</span>
                    </div>
                    <span class="font-body-sm text-body-sm text-secondary">Run directly on Windows (WSL/Bio3D), macOS, or Linux:</span>
                    <pre class="bg-surface p-2.5 rounded border border-border-subtle font-mono text-[12px] text-primary overflow-x-auto select-all">git clone https://github.com/voidomin/AlignX.git
cd AlignX &amp;&amp; python scripts/launch_desktop.py</pre>
                </div>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <a href="https://github.com/voidomin/AlignX" target="_blank" rel="noopener noreferrer" class="btn-secondary px-4 py-2 rounded-md font-label-md text-label-md flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-[16px]">code</span>
                    GitHub Repository
                </a>
                <button id="dismiss-desktop-modal-btn" type="button" class="btn-primary px-4 py-2 rounded-md font-label-md text-label-md">
                    Got it, thanks!
                </button>
            </div>
        </div>
    `,document.body.appendChild(t);let n=document.activeElement,r=e=>{e.key===`Escape`&&(e.preventDefault(),i())},i=()=>{document.removeEventListener(`keydown`,r),t.remove(),n?.focus?.()};document.addEventListener(`keydown`,r);let a=t.querySelector(`#close-desktop-modal-btn`);a&&a.addEventListener(`click`,i);let o=t.querySelector(`#dismiss-desktop-modal-btn`);o&&o.addEventListener(`click`,i),t.addEventListener(`click`,e=>{e.target===t&&i()}),a?.focus()}function j(e){return String(e??``).replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`).replaceAll(`"`,`&quot;`).replaceAll(`'`,`&#39;`)}var ia={rmsd:{title:`Shape Difference (RMSD)`,badge:`Shape Match`,summary:`Measures how much the 3D structures diverge on average in Angstroms (Å).`,detail:`Scores below 2.0 Å mean the proteins are nearly identical twins in 3D shape; scores above 4.0 Å indicate noticeably different shapes.`,ruleOfThumb:`< 2.0 Å: Close match | > 4.0 Å: Distinct difference`},tmScore:{title:`Fold Family Match (TM-score)`,badge:`Fold Match`,summary:`A normalized similarity score ranging from 0.0 to 1.0.`,detail:`Unlike sequence-only comparisons, TM-score evaluates 3D architecture. Any score above 0.5 proves both proteins share the exact same structural fold family.`,ruleOfThumb:`> 0.50: Same structural fold family | < 0.30: Unrelated folds`},ramachandran:{title:`Protein Physical Health (Ramachandran)`,badge:`Backbone Health`,summary:`A quality check on the protein backbone dihedral angles.`,detail:`Checks if amino acid residues sit in physically natural, unstrained geometry. Outliers highlight possible structural distortion or modeling errors.`,ruleOfThumb:`> 95% Favored: Healthy physical model`},ligandPocket:{title:`Medicine Docking Cavity (Binding Pocket)`,badge:`Drug Target`,summary:`A 3D surface cavity where drug molecules can anchor.`,detail:`Identifies druggable pockets on the protein surface where therapeutic compounds or natural cofactors bind to switch biological activity on or off.`,ruleOfThumb:`Larger volume & high SASA indicate prime docking sites`},clinvar:{title:`Human Disease Link (ClinVar)`,badge:`Medical Impact`,summary:`Connects genetic mutations directly to human medical records.`,detail:`Surfaces whether a specific amino acid substitution is medically classified as Pathogenic (causes disease), Benign (harmless variation), or Uncertain.`,ruleOfThumb:`Pathogenic = Clinically confirmed disease variant`},discover:{title:`Unknown Protein Decoder (Discovery Mode)`,badge:`Mystery Decoder`,summary:`Predicts biological function for unannotated 3D models.`,detail:`Searches global structural databases using Foldseek to find known proteins that share the same 3D fold, then aggregates functional GO terms and domains.`,ruleOfThumb:`Structure is conserved millions of years longer than sequence`},rmsf:{title:`Per-Residue Flexibility (RMSF)`,badge:`Loop Motion`,summary:`Shows which individual amino acid positions move or flex the most across aligned structures.`,detail:`High RMSF peaks usually correspond to flexible surface loops or hinge regions that open and close during catalysis, while low RMSF valleys mark the rigid structural core.`,ruleOfThumb:`Low (< 1.0 Å): Rigid core | High (> 2.5 Å): Flexible loop or hinge`},sasa:{title:`Exposed Surface Area (SASA)`,badge:`Water Exposure`,summary:`Measures how much of a pocket or residue is reachable by water molecules (in Å²).`,detail:`Solvent Accessible Surface Area (Shrake-Rupley) tells you whether a binding site is buried deep inside the protein core or open on the surface for ligands to enter.`,ruleOfThumb:`High SASA = Exposed surface cleft | Low SASA = Buried hydrophobic pocket`},bFactor:{title:`Atomic Uncertainty / Confidence (B-factor & pLDDT)`,badge:`Model Confidence`,summary:`Indicates thermal vibration in crystal structures (B-factor) or AI confidence in AlphaFold models (pLDDT).`,detail:`In X-ray crystallography, lower B-factors mean sharper, more certain atomic coordinates. In AlphaFold predictions, the B-factor column stores pLDDT (0-100), where > 90 is very high confidence.`,ruleOfThumb:`Crystal B-factor < 30: Ordered | AlphaFold pLDDT > 70: Confident fold`},shannonEntropy:{title:`Evolutionary Conservation (Shannon Entropy)`,badge:`Evolution Score`,summary:`Measures how strictly evolution preserves each amino acid across related species.`,detail:`Calculated from NCBI BLAST homologs: positions that never mutate across hundreds of species (low entropy / high conservation) almost always form the catalytic active site or essential fold core.`,ruleOfThumb:`Strictly conserved residues = Essential for biological function`},lipinski:{title:`Oral Pill-Likeness (Lipinski Rule of 5)`,badge:`Pill Rule`,summary:`Evaluates whether a small molecule is compact and balanced enough to work as an oral pill.`,detail:`Christopher Lipinski showed most orally active medicines keep Molecular Weight ≤ 500 Da, lipophilicity (XLogP) ≤ 5, H-bond donors ≤ 5, and H-bond acceptors ≤ 10 (allowing at most 1 violation).`,ruleOfThumb:`0–1 violations: Orally drug-like | ≥ 2 violations: Needs non-oral delivery or optimization`},tpsa:{title:`Topological Polar Surface Area (TPSA)`,badge:`Cell Crossing`,summary:`Measures the polar surface footprint (in Å²) that governs how easily a drug crosses cell membranes.`,detail:`Veber showed molecules with TPSA ≤ 140 Å² and ≤ 10 rotatable bonds typically achieve good oral intestinal absorption, while TPSA < 79 Å² helps cross into the brain.`,ruleOfThumb:`≤ 140 Å²: Good oral absorption | < 79 Å²: CNS / brain candidate`},bbb:{title:`Blood-Brain Barrier Permeability (BOILED-Egg)`,badge:`Brain Access`,summary:`Estimates passive penetration across the protective blood-brain barrier from TPSA, XLogP, and MW.`,detail:`CNS drugs targeting brain receptors generally need High/Moderate passive BBB permeability, whereas peripheral drugs often prefer Low BBB crossing to avoid neurological side effects.`,ruleOfThumb:`High: TPSA < 79 Å² & XLogP 0.4–6.0 | Low: Stays outside CNS`}},aa=[{step:`1`,title:`Load a Classic Pair in Workspace`,description:`Pick a curated Quick Start example (such as Active vs. Inactive Kinase or Hemoglobin) or type 2+ PDB/AlphaFold IDs.`},{step:`2`,title:`Run 3D Structural Superposition`,description:`Click "Run Alignment" to superimpose the proteins in 3D with Mustang and calculate pairwise RMSD & TM-scores.`},{step:`3`,title:`Read the Sequence & 3D Verdict`,description:`Open the Sequence tab to see if the 3D fold is conserved even when sequence identity is low (< 30%), and click any residue to focus it in 3D.`},{step:`4`,title:`Inspect Pockets, Quality & Export`,description:`Check Ramachandran backbone health in Analytics, inspect drug bioactivity in Ligands, and download your PDF Lab Report or Jupyter Notebook.`}];function M(e,t=``){let n=ia[e];if(!n)return j(t);let r=j(n.title),i=j(n.detail),a=j(n.ruleOfThumb),o=j(n.badge);return`
        <span class="inline-flex items-center gap-1 group/rosetta relative select-none">
            ${t?`<span class="mr-1">${j(t)}</span>`:``}
            <button type="button" class="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium normal-case tracking-normal bg-surface-raised border border-border-subtle text-secondary hover:text-accent focus:outline-none focus:text-accent transition-colors" aria-label="About ${r}">
                <span class="material-symbols-outlined text-[13px] mr-0.5 text-accent">lightbulb</span>
                ${o}
            </button>
            <span role="tooltip" class="pointer-events-none absolute top-full left-0 mt-2 w-64 max-w-[calc(100vw-2rem)] p-2.5 rounded-lg bg-surface border border-border shadow-panel text-[12px] leading-relaxed normal-case tracking-normal text-left font-normal text-primary opacity-0 group-hover/rosetta:opacity-100 group-focus-within/rosetta:opacity-100 transition-opacity z-50">
                <span class="font-bold text-accent block mb-1">${r}</span>
                <span class="text-secondary block mb-1.5">${i}</span>
                <span class="text-[11px] font-mono text-muted block border-t border-border-subtle pt-1">${a}</span>
            </span>
        </span>
    `}function N(){let e=document.getElementById(`rosetta-glossary-modal`);e&&e.remove();let t=document.createElement(`div`);t.id=`rosetta-glossary-modal`,t.className=`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm transition-opacity duration-200`,t.innerHTML=`
        <div role="dialog" aria-modal="true" aria-labelledby="glossary-modal-title" class="relative w-full max-w-4xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center text-accent shrink-0">
                        <span class="material-symbols-outlined text-[22px]">school</span>
                    </div>
                    <div>
                        <h3 id="glossary-modal-title" class="font-headline-sm text-headline-sm font-bold text-primary">Student Lab Guide &amp; Rosetta Stone Glossary</h3>
                        <p class="font-body-sm text-body-sm text-secondary">Plain-English guide to structural alignment workflows, metrics, and drug discovery indicators.</p>
                    </div>
                </div>
                <button id="close-glossary-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close glossary modal">
                    <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
            </div>

            <div class="flex flex-col gap-2">
                <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">4-Step Lab Workflow</span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    ${aa.map(e=>`
        <div class="p-3 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-1">
            <div class="flex items-center gap-2">
                <span class="w-5 h-5 rounded-full bg-accent-muted text-accent font-mono text-[11px] font-bold flex items-center justify-center shrink-0">${j(e.step)}</span>
                <span class="font-label-md text-label-md font-semibold text-primary">${j(e.title)}</span>
            </div>
            <p class="font-body-sm text-[11px] text-secondary leading-relaxed pl-7">${j(e.description)}</p>
        </div>
    `).join(``)}
                </div>
            </div>

            <div class="flex flex-col gap-2.5 pt-2 border-t border-border">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Rosetta Stone Metric Dictionary (13 Core Concepts)</span>
                    <input id="glossary-search-input" type="search" placeholder="Filter terms (e.g. RMSD, TM-score, ClinVar)..." aria-label="Filter glossary terms" class="bg-surface-raised border border-border-subtle rounded-md px-2.5 py-1 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent w-64" />
                </div>
                <div id="glossary-cards-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    ${Object.entries(ia).map(([e,t])=>`
        <div data-term-card="${j(e)}" class="rosetta-glossary-card p-3.5 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
                <span class="font-label-md text-label-md font-semibold text-primary">${j(t.title)}</span>
                <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent shrink-0">${j(t.badge)}</span>
            </div>
            <p class="font-body-sm text-body-sm text-primary">${j(t.summary)}</p>
            <p class="font-body-sm text-[11px] text-secondary leading-relaxed">${j(t.detail)}</p>
            <div class="mt-auto pt-1.5 border-t border-border-subtle font-mono text-[11px] text-accent">
                Rule of thumb: ${j(t.ruleOfThumb)}
            </div>
        </div>
    `).join(``)}
                </div>
                <div id="glossary-empty-state" class="hidden py-4 text-center font-body-sm text-secondary">No glossary terms match your filter.</div>
            </div>

            <div class="flex items-center justify-end pt-2 border-t border-border">
                <button id="dismiss-glossary-modal-btn" type="button" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Got it</button>
            </div>
        </div>
    `,document.body.appendChild(t);let n=document.activeElement,r=()=>{document.removeEventListener(`keydown`,i),t.remove(),n?.focus?.()},i=e=>{e.key===`Escape`&&(e.preventDefault(),r())};document.addEventListener(`keydown`,i),t.querySelector(`#close-glossary-modal-btn`)?.addEventListener(`click`,r),t.querySelector(`#dismiss-glossary-modal-btn`)?.addEventListener(`click`,r),t.addEventListener(`click`,e=>{e.target===t&&r()});let a=t.querySelector(`#glossary-search-input`),o=t.querySelector(`#glossary-empty-state`);return a?.addEventListener(`input`,()=>{let e=a.value.trim().toLowerCase(),n=0;t.querySelectorAll(`.rosetta-glossary-card`).forEach(t=>{let r=!e||t.textContent.toLowerCase().includes(e);t.classList.toggle(`hidden`,!r),r&&(n+=1)}),o?.classList.toggle(`hidden`,n>0)}),a?.focus(),t}var P=null;function oa(){let e=document.getElementById(`shortcuts-modal-overlay`);if(e){P?P():e.remove();return}let t=document.createElement(`div`);t.id=`shortcuts-modal-overlay`,t.className=`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-opacity duration-200`,t.innerHTML=`
        <div role="dialog" aria-modal="true" aria-labelledby="shortcuts-modal-title" class="relative w-full max-w-2xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div class="flex items-start justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
                        <span class="material-symbols-outlined text-[24px]">keyboard</span>
                    </div>
                    <div>
                        <h3 id="shortcuts-modal-title" class="font-headline-sm text-headline-sm font-bold text-primary">Keyboard Shortcuts</h3>
                        <p class="font-body-sm text-body-sm text-secondary">Quick navigation and 3D molecular instrument controls.</p>
                    </div>
                </div>
                <button id="close-shortcuts-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close shortcuts modal">
                    <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
            </div>

            <!-- Shortcuts Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <!-- Group 1: Navigation -->
                <div class="p-3.5 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-2.5">
                    <span class="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-accent">Tabs &amp; Navigation</span>
                    <div class="flex items-center justify-between text-body-sm">
                        <span class="text-secondary">Jump to tab (1 to 9)</span>
                        <div class="flex gap-1 font-mono">
                            <kbd class="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">1</kbd>
                            <span class="text-muted">–</span>
                            <kbd class="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">9</kbd>
                        </div>
                    </div>
                    <div class="flex items-center justify-between text-body-sm">
                        <span class="text-secondary">Switch adjacent tabs</span>
                        <div class="flex gap-1">
                            <kbd class="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">←</kbd>
                            <kbd class="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">→</kbd>
                        </div>
                    </div>
                    <div class="flex items-center justify-between text-body-sm">
                        <span class="text-secondary">First / Last tab</span>
                        <div class="flex gap-1">
                            <kbd class="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">Home</kbd>
                            <kbd class="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">End</kbd>
                        </div>
                    </div>
                </div>

                <!-- Group 2: 3D Molecular Viewport -->
                <div class="p-3.5 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-2.5">
                    <span class="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-accent">3D Viewport Controls</span>
                    <div class="flex items-center justify-between text-body-sm">
                        <span class="text-secondary">Reset camera &amp; center</span>
                        <kbd class="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">R</kbd>
                    </div>
                    <div class="flex items-center justify-between text-body-sm">
                        <span class="text-secondary">Toggle continuous spin</span>
                        <kbd class="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">S</kbd>
                    </div>
                    <div class="flex items-center justify-between text-body-sm">
                        <span class="text-secondary">Distance measure mode</span>
                        <kbd class="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">M</kbd>
                    </div>
                    <div class="flex items-center justify-between text-body-sm">
                        <span class="text-secondary">Toggle fullscreen</span>
                        <kbd class="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">F</kbd>
                    </div>
                </div>

                <!-- Group 3: Help & Reference -->
                <div class="p-3.5 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-2.5 sm:col-span-2">
                    <span class="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-accent">Assistance &amp; Modals</span>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div class="flex items-center justify-between text-body-sm">
                            <span class="text-secondary">Lab Guide &amp; Glossary</span>
                            <kbd class="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">H</kbd>
                        </div>
                        <div class="flex items-center justify-between text-body-sm">
                            <span class="text-secondary">This shortcut sheet</span>
                            <kbd class="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">?</kbd>
                        </div>
                        <div class="flex items-center justify-between text-body-sm">
                            <span class="text-secondary">Close active modal</span>
                            <kbd class="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary">Esc</kbd>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Pro-tip footer -->
            <div class="flex items-center justify-between pt-3 border-t border-border-subtle text-body-sm text-secondary">
                <span class="font-label-sm text-[11px] text-muted">Shortcuts are disabled while focused inside inputs or search boxes.</span>
                <button id="dismiss-shortcuts-btn" type="button" class="btn-primary px-3 py-1.5 rounded-md font-label-sm text-label-sm">Got it</button>
            </div>
        </div>
    `,document.body.appendChild(t);let n=document.activeElement,r=e=>{e.key===`Escape`&&(e.preventDefault(),i())},i=()=>{document.removeEventListener(`keydown`,r),P===i&&(P=null),t.remove(),n?.focus?.()};P=i,t.querySelector(`#close-shortcuts-modal-btn`)?.addEventListener(`click`,i),t.querySelector(`#dismiss-shortcuts-btn`)?.addEventListener(`click`,i),t.addEventListener(`click`,e=>{e.target===t&&i()}),document.addEventListener(`keydown`,r),t.querySelector(`#close-shortcuts-modal-btn`)?.focus()}var sa=`structscope:experience-mode`,F=[{key:`explorer`,label:`Explorer`,icon:`rocket_launch`,audience:`Ages 8+ & Curious Minds`,summary:`Story tours, friendly analogies, plain-English search, and zero intimidating jargon.`},{key:`student`,label:`Student`,icon:`school`,audience:`High School & University`,summary:`Guided virtual lab bench with Rosetta Stone metric tooltips and plain-English verdicts.`},{key:`researcher`,label:`Researcher`,icon:`biotech`,audience:`PhD & Biotech R&D`,summary:`Full structural workbench, raw matrices, batch screens, system telemetry, and publication exports.`}],ca=new Set(F.map(e=>e.key)),la=new Set;function I(){try{let e=localStorage.getItem(sa);if(e&&ca.has(e))return e}catch{}return`student`}function ua(e){if(!ca.has(e))return I();try{localStorage.setItem(sa,e)}catch{}return la.forEach(t=>{try{t(e)}catch(e){console.error(`Experience mode listener error:`,e)}}),e}function L(e){return la.add(e),()=>la.delete(e)}function da(e=0,t=0){let n=e>0?e:Math.max(1,Math.round(t/8)),r=Math.max(1.2,.28*Math.cbrt(n)*3.2),i=Math.max(100,Math.round(75e3/r));return{diameterNm:Number(r.toFixed(1)),perHumanHair:i,headline:`~${r.toFixed(1)} nm wide`,analogy:`Stack ~${i.toLocaleString(`en-US`)} of these side-by-side to match the thickness of 1 human hair!`}}var R={ALA:{letter:`A`,name:`Alanine`,group:`Hydrophobic`,charge:0,volume:88.6,hydropathy:1.8,kidRole:`Compact water-shy spacer brick`},ARG:{letter:`R`,name:`Arginine`,group:`Positively Charged`,charge:1,volume:173.4,hydropathy:-4.5,kidRole:`Long positive magnet arm`},ASN:{letter:`N`,name:`Asparagine`,group:`Polar Uncharged`,charge:0,volume:114.1,hydropathy:-3.5,kidRole:`Water-friendly Velcro hook`},ASP:{letter:`D`,name:`Aspartate`,group:`Negatively Charged`,charge:-1,volume:111.1,hydropathy:-3.5,kidRole:`Short negative magnet brick`},CYS:{letter:`C`,name:`Cysteine`,group:`Special (Disulfide)`,charge:0,volume:108.5,hydropathy:2.5,kidRole:`Sulfur staple lock that welds chains`},GLN:{letter:`Q`,name:`Glutamine`,group:`Polar Uncharged`,charge:0,volume:143.8,hydropathy:-3.5,kidRole:`Reachable water-loving connector`},GLU:{letter:`E`,name:`Glutamate`,group:`Negatively Charged`,charge:-1,volume:138.4,hydropathy:-3.5,kidRole:`Strong negative electric brick`},GLY:{letter:`G`,name:`Glycine`,group:`Special (Flexible)`,charge:0,volume:60.1,hydropathy:-.4,kidRole:`Super-tiny bendy hinge`},HIS:{letter:`H`,name:`Histidine`,group:`Positively Charged`,charge:.5,volume:153.2,hydropathy:-3.2,kidRole:`Smart pH switch in enzyme active sites`},ILE:{letter:`I`,name:`Isoleucine`,group:`Hydrophobic`,charge:0,volume:166.7,hydropathy:4.5,kidRole:`Greasy core-packing block`},LEU:{letter:`L`,name:`Leucine`,group:`Hydrophobic`,charge:0,volume:166.7,hydropathy:3.8,kidRole:`Water-hating core pillar`},LYS:{letter:`K`,name:`Lysine`,group:`Positively Charged`,charge:1,volume:168.6,hydropathy:-3.9,kidRole:`Flexible positive surface antenna`},MET:{letter:`M`,name:`Methionine`,group:`Hydrophobic`,charge:0,volume:162.9,hydropathy:1.9,kidRole:`Protein starter brick with sulfur`},PHE:{letter:`F`,name:`Phenylalanine`,group:`Aromatic Hydrophobic`,charge:0,volume:189.9,hydropathy:2.8,kidRole:`Flat carbon ring shield`},PRO:{letter:`P`,name:`Proline`,group:`Special (Rigid Kink)`,charge:0,volume:112.7,hydropathy:-1.6,kidRole:`Stiff corner piece that bends helices`},SER:{letter:`S`,name:`Serine`,group:`Polar Uncharged`,charge:0,volume:89,hydropathy:-.8,kidRole:`Small water-loving chemical trigger`},THR:{letter:`T`,name:`Threonine`,group:`Polar Uncharged`,charge:0,volume:116.1,hydropathy:-.7,kidRole:`Branched water-friendly connector`},TRP:{letter:`W`,name:`Tryptophan`,group:`Aromatic Hydrophobic`,charge:0,volume:227.8,hydropathy:-.9,kidRole:`Giant double-ring anchor brick`},TYR:{letter:`Y`,name:`Tyrosine`,group:`Aromatic Polar`,charge:0,volume:193.6,hydropathy:-1.3,kidRole:`Signaling ring with a water-friendly tip`},VAL:{letter:`V`,name:`Valine`,group:`Hydrophobic`,charge:0,volume:140,hydropathy:4.2,kidRole:`V-shaped water-shy brick`}},eo=Object.fromEntries(Object.entries(R).map(([e,t])=>[t.letter,e])),to=[{key:`W`,label:`Giant Brick (Trp)`,explorerLabel:`Make it Huge!`,icon:`open_in_full`},{key:`V`,label:`Greasy Brick (Val)`,explorerLabel:`Make it Water-Shy!`,icon:`water_drop`},{key:`R`,label:`Positive Charge (Arg)`,explorerLabel:`+ Electric Magnet`,icon:`bolt`},{key:`E`,label:`Negative Charge (Glu)`,explorerLabel:`- Electric Magnet`,icon:`electric_bolt`},{key:`G`,label:`Tiny Hinge (Gly)`,explorerLabel:`Make it Floppy!`,icon:`gesture`},{key:`P`,label:`Rigid Kink (Pro)`,explorerLabel:`Lock a Corner!`,icon:`turn_sharp_right`}];function z(e){let t=(e||``).trim().toUpperCase();if(R[t])return{three:t,...R[t]};if(eo[t]){let e=eo[t];return{three:e,...R[e]}}return null}function no(e,t,n,r,i){let a=e.charge*t.charge<0,o=t.letter===`P`&&e.letter!==`P`,s=0,c=[];return Math.abs(n)>=85?(s+=2,c.push(n>0?`major steric crowding (+volume)`:`large core cavity loss (-volume)`)):Math.abs(n)>=45&&(s+=1,c.push(n>0?`moderate side-chain bulk increase`:`side-chain truncation`)),a?(s+=2,c.push(`electrostatic charge reversal`)):Math.abs(i)>=1&&(s+=1,c.push(`net charge shift`)),Math.abs(r)>=4.5?(s+=2,c.push(r>0?`polar-to-greasy polarity flip (aggregation risk)`:`buried hydrophobic-to-polar disruption`)):Math.abs(r)>=2.5&&(s+=1,c.push(`hydrophobicity shift`)),o&&(s+=2,c.push(`Proline backbone ring kinks alpha-helices`)),{riskScore:s,reasons:c,chargeReversal:a,prolineKink:o}}function ro({prolineKink:e,chargeReversal:t,hydropathyDelta:n}){return e?`It bends the beam at a stiff angle!`:t?`It flips the magnet backwards!`:Math.abs(n)>=4.5?`It turns a water-loving spot greasy and sticky (like in Sickle Cell)!`:`The new brick is way too different in size!`}function io(e,t,n,r){if(n===`broken`){let n=ro(r);return`Whoa! Swapping ${e.name} (${e.kidRole.toLowerCase()}) for ${t.name} (${t.kidRole.toLowerCase()}) jams the puzzle! ${n}`}return n===`wobbly`?`Careful! Swapping ${e.name} for ${t.name} makes this spot wiggle differently because the brick changed size or stickiness, though the protein might still hold together.`:`Nice swap! ${t.name} is pretty similar to ${e.name}, so the protein machine should keep working smoothly.`}function B(e){return e>0?`+${e}`:`${e}`}function ao(e,t){let n=z(e),r=z(t);if(!n||!r)return null;if(n.letter===r.letter)return{sameResidue:!0,severity:`happy`,badge:`Unchanged (Wild-Type)`,volumeDelta:0,hydropathyDelta:0,chargeDelta:0,explorerText:`That spot is already a ${n.name} (${n.kidRole.toLowerCase()}) — the protein stays completely happy!`,studentText:`Silent / identical residue (${n.name} ${n.letter} → ${r.letter}): zero steric or electrostatic change.`,researcherText:`${n.three} (${n.letter}) unchanged: ΔV = 0.0 Å³, ΔHydropathy = 0.0, Δq = 0.`};let i=Number((r.volume-n.volume).toFixed(1)),a=Number((r.hydropathy-n.hydropathy).toFixed(1)),o=Number((r.charge-n.charge).toFixed(1)),{riskScore:s,reasons:c,chargeReversal:l,prolineKink:u}=no(n,r,i,a,o),d=`happy`,f=`Likely Tolerated ("Still Happy")`;s>=3?(d=`broken`,f=`High Disruption Risk ("Structure Stressed!")`):s>=1&&(d=`wobbly`,f=`Moderate Shift ("A Bit Wobbly")`);let p=io(n,r,d,{prolineKink:u,chargeReversal:l,hydropathyDelta:a}),m=c.length>0?c.join(`, `):`conservative physicochemical substitution`,h=`${n.name} (${n.letter}) → ${r.name} (${r.letter}): ${m}. Side-chain volume shifts by ${B(i)} Å³ and hydropathy by ${B(a)}.`,g=`${n.three}→${r.three}: ΔV = ${B(i)} Å³, ΔKD = ${B(a)}, Δq = ${B(o)} (${m}).`;return{sameResidue:!1,severity:d,badge:f,volumeDelta:i,hydropathyDelta:a,chargeDelta:o,reasons:c,explorerText:p,studentText:h,researcherText:g}}var V=[{key:`workspace`,label:`Workspace`,group:`Workspace`,stageLabel:`1. Setup`},{key:`ligands`,label:`Ligands`,group:`Results`,stageLabel:`2. Results`},{key:`sequence`,label:`Sequence`,group:`Results`},{key:`analytics`,label:`Analytics`,group:`Results`},{key:`clusters`,label:`Clusters`,group:`Results`},{key:`comparison`,label:`Diff Runs`,group:`Manage`,stageLabel:`3. Manage`},{key:`history`,label:`History`,group:`Manage`},{key:`dashboard`,label:`Dashboard`,group:`Manage`},{key:`settings`,label:`Settings`,group:`Manage`}],oo=new Set(V.filter(e=>e.group===`Results`).map(e=>e.key)),so=class{constructor(e){this.onTabChange=e.onTabChange,this.onExportData=e.onExportData,this.onNewWorkspace=e.onNewWorkspace,this.activeTab=`workspace`,this.hasActiveRun=!1,this.element=null,this.memoryInterval=null,this._unsubscribeMode=L(()=>{this._updateExperiencePickerUI()})}render(){let e=document.createElement(`header`);return e.className=`sticky top-0 z-50 bg-surface border-b border-border shrink-0`,e.innerHTML=`
            <div class="max-w-[1600px] mx-auto px-4 lg:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-4">
                <div class="flex items-center gap-2.5 shrink-0">
                    <svg class="w-6 h-6 shrink-0" viewBox="0 0 64 64" fill="none" aria-label="StructScope logo" role="img">
                        <rect width="64" height="64" rx="14" fill="#1E1813" stroke="#2C2620" stroke-width="2"/>
                        <line x1="32" y1="9" x2="32" y2="14" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <line x1="32" y1="50" x2="32" y2="55" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <line x1="9" y1="32" x2="14" y2="32" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <line x1="50" y1="32" x2="55" y2="32" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <circle cx="32" cy="32" r="9.5" fill="none" stroke="#EDE7DC" stroke-width="1.2" stroke-opacity="0.35" stroke-dasharray="2.5 2"/>
                        <path d="M 48 16 C 41 21, 37 27, 32 32 C 27 37, 23 43, 16 48" stroke="#F59E0B" stroke-width="4.5" stroke-linecap="round"/>
                        <path d="M 16 16 C 23 21, 27 27, 32 32 C 37 37, 41 43, 48 48" stroke="#E2846A" stroke-width="4.5" stroke-linecap="round"/>
                        <circle cx="16" cy="16" r="3.5" fill="#E2846A"/>
                        <circle cx="48" cy="48" r="3.5" fill="#E2846A"/>
                        <circle cx="48" cy="16" r="3.5" fill="#F59E0B"/>
                        <circle cx="16" cy="48" r="3.5" fill="#F59E0B"/>
                        <circle cx="32" cy="32" r="5" fill="#1E1813" stroke="#EDE7DC" stroke-width="2"/>
                        <circle cx="32" cy="32" r="2.5" fill="#E2846A"/>
                    </svg>
                    <span class="font-headline-md text-headline-md font-bold text-primary">StructScope</span>
                </div>

                <div id="topbar-tabs-wrapper" class="flex items-center w-full lg:w-auto lg:flex-1 min-w-0">
                    <button id="topbar-scroll-left" class="hidden shrink-0 w-8 h-8 items-center justify-center rounded-md bg-surface border border-border-subtle text-secondary hover:text-primary transition-colors mr-1" title="Scroll tabs left" aria-label="Scroll tabs left">
                        <span class="material-symbols-outlined text-[16px]">chevron_left</span>
                    </button>
                    <nav id="topbar-tabs" role="tablist" class="flex items-center gap-1 min-w-0 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        ${V.map((e,t)=>`
                            ${t>0&&e.group!==V[t-1].group?`<div class="w-px h-5 bg-border-subtle mx-1.5 shrink-0" aria-hidden="true"></div>`:``}
                            ${e.group===`Results`&&e.key===`ligands`?`<span id="topbar-results-dot" class="hidden 2xl:hidden w-1.5 h-1.5 rounded-full bg-accent shrink-0 mr-0.5" title="Active alignment results ready" aria-hidden="true"></span>`:``}
                            ${e.stageLabel?`<span data-group-label="${e.group}" class="hidden 2xl:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted select-none whitespace-nowrap" aria-hidden="true">${e.stageLabel}</span>`:``}
                            <button data-tab="${e.key}" role="tab" class="tab-trigger px-2.5 py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors" aria-selected="${e.key===`workspace`}" tabindex="${e.key===`workspace`?`0`:`-1`}">${e.label}</button>
                        `).join(``)}
                    </nav>
                    <button id="topbar-scroll-right" class="hidden shrink-0 w-8 h-8 items-center justify-center rounded-md bg-surface border border-border-subtle text-secondary hover:text-primary transition-colors ml-1" title="Scroll tabs right" aria-label="Scroll tabs right">
                        <span class="material-symbols-outlined text-[16px]">chevron_right</span>
                    </button>
                </div>

                <div class="flex items-center flex-wrap lg:flex-nowrap gap-1.5 shrink-0 font-mono text-label-sm">
                    <details id="topbar-experience-picker" class="relative group">
                        <summary class="btn-secondary px-2 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden" title="Switch Experience Lens (Ages 8+ Explorer, Student Lab, or PhD Researcher)">
                            <span id="topbar-experience-icon" class="material-symbols-outlined text-[15px] text-accent">school</span>
                            <span id="topbar-experience-label">Student</span>
                            <span class="material-symbols-outlined text-[14px] text-secondary transition-transform group-open:rotate-180">expand_more</span>
                        </summary>
                        <div class="absolute left-0 lg:left-auto lg:right-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] p-2 rounded-lg bg-surface border border-border shadow-xl z-50 flex flex-col gap-1 font-body-sm">
                            <span class="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-secondary">Experience Lens</span>
                            ${F.map(e=>`
                                <button type="button" data-exp-mode="${e.key}" class="topbar-exp-option text-left p-2 rounded-md hover:bg-surface-raised transition-colors flex flex-col gap-0.5">
                                    <span class="flex items-center justify-between font-label-md text-label-md text-primary font-semibold">
                                        <span class="inline-flex items-center gap-1.5">
                                            <span class="material-symbols-outlined text-[15px] text-accent">${e.icon}</span>
                                            ${e.label}
                                        </span>
                                        <span class="font-mono text-[10px] text-muted">${e.audience}</span>
                                    </span>
                                    <span class="text-[11px] text-secondary leading-snug">${e.summary}</span>
                                </button>
                            `).join(``)}
                        </div>
                    </details>
                    <button id="topbar-glossary-btn" class="btn-secondary px-2 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1" title="Open Student Lab Guide &amp; Rosetta Stone Metric Glossary" aria-label="Student Lab Guide and Metric Glossary">
                        <span class="material-symbols-outlined text-[15px] text-accent">school</span>
                        <span class="hidden 2xl:inline">Lab Guide</span>
                    </button>
                    <button id="topbar-shortcuts-btn" class="btn-secondary px-2 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-0.5" title="Keyboard Shortcuts (?)" aria-label="Keyboard Shortcuts">
                        <span class="material-symbols-outlined text-[15px] text-secondary">keyboard</span>
                        <span class="font-mono text-[11px] text-muted">?</span>
                    </button>
                    <button id="topbar-new-ws-btn" class="btn-secondary px-2.5 py-1.5 rounded-md font-label-sm text-label-sm">New Workspace</button>
                    <button id="topbar-export-btn" class="btn-secondary px-2.5 py-1.5 rounded-md font-label-sm text-label-sm">Export</button>
                    <details id="topbar-system-disclosure" class="relative group">
                        <summary class="flex items-center gap-1.5 px-2 py-1.5 rounded-md bg-surface-raised border border-border-subtle text-[11px] text-secondary hover:text-primary cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden" title="Engine health, memory diagnostics &amp; desktop edition">
                            <span id="topbar-health-dot" class="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true"></span>
                            <span class="hidden xl:inline">System</span>
                            <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-180">expand_more</span>
                        </summary>
                        <div class="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] p-3 rounded-lg bg-surface border border-border shadow-xl z-50 flex flex-col gap-2.5 text-[11px]">
                            <div class="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                                <span id="topbar-health-status" class="text-secondary truncate">Alignment engine: Checking...</span>
                            </div>
                            <div class="flex items-center justify-between flex-wrap lg:flex-nowrap gap-2 pb-2 border-b border-border-subtle">
                                <span class="text-secondary">Server RAM: <strong id="topbar-ram-text" class="text-primary font-mono">--</strong></span>
                                <button id="topbar-free-ram-btn" class="text-accent hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-accent" title="Runs garbage collection on the shared server process">Free up memory</button>
                            </div>
                            <button id="topbar-download-desktop-btn" class="btn-secondary w-full px-2.5 py-1.5 rounded-md font-label-sm text-label-sm flex items-center justify-center gap-1.5" title="Download Desktop Edition for unlimited large files &amp; private local compute">
                                <span class="material-symbols-outlined text-[15px] text-accent">desktop_windows</span>
                                <span>Desktop App</span>
                            </button>
                        </div>
                    </details>
                </div>
            </div>
        `,this.element=e,this.updateTabStyles(),this._updateExperiencePickerUI(),this.setupEventListeners(),this.setupTabScrollAffordance(),this.startMemoryTracking(),e}_updateExperiencePickerUI(){if(!this.element)return;let e=I(),t=F.find(t=>t.key===e)||F[1],n=this.element.querySelector(`#topbar-experience-icon`),r=this.element.querySelector(`#topbar-experience-label`);n&&(n.textContent=t.icon),r&&(r.textContent=t.label),this.element.querySelectorAll(`.topbar-exp-option`).forEach(t=>{let n=t.dataset.expMode===e;t.classList.toggle(`bg-surface-raised`,n),t.classList.toggle(`border`,n),t.classList.toggle(`border-accent/40`,n)})}setupTabScrollAffordance(){let e=this.element.querySelector(`#topbar-tabs`),t=this.element.querySelector(`#topbar-scroll-left`),n=this.element.querySelector(`#topbar-scroll-right`),r=()=>{let r=e.scrollLeft>2,i=e.scrollLeft+e.clientWidth<e.scrollWidth-2;t.classList.toggle(`hidden`,!r),t.classList.toggle(`flex`,r),n.classList.toggle(`hidden`,!i),n.classList.toggle(`flex`,i)};t.addEventListener(`click`,()=>e.scrollBy({left:-150,behavior:`smooth`})),n.addEventListener(`click`,()=>e.scrollBy({left:150,behavior:`smooth`})),e.addEventListener(`scroll`,r),window.addEventListener(`resize`,r),typeof ResizeObserver<`u`&&(this._tabResizeObserver=new ResizeObserver(r),this._tabResizeObserver.observe(e)),document.fonts?.ready?.then(r).catch(()=>{}),this._updateScrollArrows=r,requestAnimationFrame(r)}setupEventListeners(){this.element.querySelectorAll(`.tab-trigger`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.tab;this.switchTab(t),this.onTabChange(t)})}),na(this.element.querySelector(`#topbar-tabs`),`.tab-trigger`,e=>{let t=e.dataset.tab;this.switchTab(t),this.onTabChange(t)}),this.element.querySelector(`#topbar-export-btn`).addEventListener(`click`,()=>this.onExportData()),this.element.querySelector(`#topbar-new-ws-btn`).addEventListener(`click`,()=>this.onNewWorkspace()),this.element.querySelector(`#topbar-glossary-btn`)?.addEventListener(`click`,()=>N()),this.element.querySelector(`#topbar-shortcuts-btn`)?.addEventListener(`click`,()=>oa()),this.element.querySelectorAll(`.topbar-exp-option`).forEach(e=>{e.addEventListener(`click`,()=>{ua(e.dataset.expMode);let t=this.element.querySelector(`#topbar-experience-picker`);t&&(t.open=!1)})});let e=this.element.querySelector(`#topbar-download-desktop-btn`);e&&e.addEventListener(`click`,()=>ra());let t=this.element.querySelector(`#topbar-free-ram-btn`);t.addEventListener(`click`,async()=>{t.innerText=`Clearing...`,t.disabled=!0;try{let e=await nt();this.updateMemoryDisplay(e.ram_mb)}catch(e){console.error(`Free memory failed:`,e)}finally{t.innerText=`Free up memory`,t.disabled=!1}}),this._wireDropdownDismiss()}_wireDropdownDismiss(){let e=Array.from(this.element.querySelectorAll(`details`));e.forEach(t=>{t.addEventListener(`toggle`,()=>{t.open&&e.forEach(e=>{e!==t&&(e.open=!1)})})}),this._onDocClickClose=t=>{this.element&&e.forEach(e=>{e.open&&!e.contains(t.target)&&(e.open=!1)})},this._onDocKeyClose=t=>{t.key===`Escape`&&this.element&&e.forEach(e=>{e.open=!1})},document.addEventListener(`click`,this._onDocClickClose),document.addEventListener(`keydown`,this._onDocKeyClose)}switchTab(e){this.activeTab=e,this.updateTabStyles()}setRunActive(e){this.hasActiveRun=!!e,this.element&&this.updateTabStyles()}updateTabStyles(){this.element.querySelectorAll(`.tab-trigger`).forEach(e=>{let t=e.dataset.tab===this.activeTab,n=!this.hasActiveRun&&oo.has(e.dataset.tab);e.className=`tab-trigger px-2.5 py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors ${t?`bg-accent-muted text-accent`:`text-secondary hover:text-primary${n?` opacity-75`:``}`}`,e.setAttribute(`aria-selected`,String(t)),e.tabIndex=t?0:-1,n&&!t?e.title=`Run an alignment in Workspace first to populate results`:e.removeAttribute(`title`),t&&e.scrollIntoView?.({behavior:`smooth`,inline:`nearest`,block:`nearest`})});let e=this.element.querySelector(`[data-group-label="Results"]`);e&&(e.innerHTML=this.hasActiveRun?`2. Results <span class="w-1.5 h-1.5 rounded-full bg-accent inline-block" aria-hidden="true"></span>`:`2. Results`);let t=this.element.querySelector(`#topbar-results-dot`);t&&(t.classList.toggle(`hidden`,!this.hasActiveRun),t.classList.toggle(`2xl:hidden`,!0)),this._updateScrollArrows&&requestAnimationFrame(this._updateScrollArrows)}startMemoryTracking(){let e=async()=>{try{let e=await tt();this.updateMemoryDisplay(e.ram_mb)}catch(e){console.warn(`Top bar memory update failed:`,e)}try{let e=await v(),t=this.element.querySelector(`#topbar-health-status`),n=this.element.querySelector(`#topbar-health-dot`);if(t&&e){if(e.mustang_installed){let r=(e.mustang_message||``).toLowerCase().includes(`wsl`)?`WSL`:`Native`;t.innerText=`Alignment engine: Ready`,t.title=`Runs via Mustang, in ${r} mode`,t.className=`text-success truncate max-w-[180px]`,n&&(n.className=`w-1.5 h-1.5 rounded-full bg-success shrink-0`)}else t.innerText=`Alignment engine: Offline`,t.title=`Mustang could not be found on the server`,t.className=`text-error truncate max-w-[180px]`,n&&(n.className=`w-1.5 h-1.5 rounded-full bg-error shrink-0`)}}catch(e){console.warn(`Top bar health update failed:`,e);let t=this.element.querySelector(`#topbar-health-status`),n=this.element.querySelector(`#topbar-health-dot`);t&&(t.innerText=`Alignment engine: Disconnected`,t.title=`Could not reach the backend server`,t.className=`text-error truncate max-w-[180px]`),n&&(n.className=`w-1.5 h-1.5 rounded-full bg-error shrink-0`)}};this.initialPollTimeout=setTimeout(()=>{e()},3e3),this.memoryInterval=setInterval(()=>{e()},2e4)}updateMemoryDisplay(e){let t=this.element.querySelector(`#topbar-ram-text`);t&&(t.innerText=`${e} MB`)}destroy(){this._updateScrollArrows&&window.removeEventListener(`resize`,this._updateScrollArrows),this._tabResizeObserver?.disconnect(),this._onDocClickClose&&document.removeEventListener(`click`,this._onDocClickClose),this._onDocKeyClose&&document.removeEventListener(`keydown`,this._onDocKeyClose),this._unsubscribeMode?.(),clearTimeout(this.initialPollTimeout),clearInterval(this.memoryInterval)}};function co(e){switch(e){case`Hydrogen Bond`:return`bg-accent`;case`Salt Bridge`:return`bg-success`;case`Van der Waals`:return`bg-muted`;case`Metal Coordination`:return`bg-error`;default:return`bg-secondary`}}function lo(e){let t=document.createElement(`tr`),n=e.resn||e.residue||`UNK`,r=typeof e.distance==`number`&&Number.isFinite(e.distance)?e.distance.toFixed(1):`--`,i=e.type||`Unknown`;return t.innerHTML=`
        <td class="px-0 py-2.5">${j(n)}</td>
        <td class="px-3 py-2.5">${j(e.chain??`?`)}</td>
        <td class="px-3 py-2.5 text-right text-secondary group-hover:text-primary">${j(e.resi??`?`)}</td>
        <td class="px-3 py-2.5 text-right font-semibold">${j(r)}</td>
        <td class="px-3 py-2.5"><span class="inline-flex items-center gap-1.5 text-secondary"><span class="w-1.5 h-1.5 rounded-full ${co(i)}"></span>${j(i)}</span></td>
    `,t}var uo=new Set([`ALA`,`VAL`,`LEU`,`ILE`,`MET`,`PHE`,`TRP`,`PRO`]),es=new Set([`ARG`,`LYS`,`HIS`]),ts=new Set([`ASP`,`GLU`]),ns=new Set([`SER`,`THR`,`ASN`,`GLN`,`TYR`,`CYS`]);function rs(e){return uo.has((e||``).toUpperCase())}function H(e){let t=(e||``).toUpperCase();return es.has(t)?`#3B82F6`:ts.has(t)?`#EF4444`:ns.has(t)?`#10B981`:`#9CA3AF`}function U(e){return rs(e)?`#EAB308`:`#06B6D4`}function is(e,t,n,r){if(!e)return;if(e.innerHTML=``,!n||n.length===0){e.innerHTML=`
            <div class="text-center py-6 text-secondary font-body-sm">
                No contacts available to map in 2D.
            </div>
        `;return}let i=document.createElementNS(`http://www.w3.org/2000/svg`,`svg`);i.setAttribute(`viewBox`,`0 0 500 300`),i.setAttribute(`class`,`w-full h-auto max-h-[320px] rounded-lg bg-surface-raised border border-border p-2`);let a=document.createElementNS(`http://www.w3.org/2000/svg`,`g`),o=document.createElementNS(`http://www.w3.org/2000/svg`,`circle`);o.setAttribute(`cx`,250),o.setAttribute(`cy`,150),o.setAttribute(`r`,`26`),o.setAttribute(`fill`,`#111827`),o.setAttribute(`stroke`,`#38BDF8`),o.setAttribute(`stroke-width`,`2.5`),a.appendChild(o);let s=document.createElementNS(`http://www.w3.org/2000/svg`,`text`);s.setAttribute(`x`,250),s.setAttribute(`y`,154),s.setAttribute(`text-anchor`,`middle`),s.setAttribute(`fill`,`#F3F4F6`),s.setAttribute(`font-family`,`monospace`),s.setAttribute(`font-size`,`11`),s.setAttribute(`font-weight`,`bold`);let c=(t||`LIG`).split(`_`)[0];s.textContent=c.length>5?c.slice(0,5):c,a.appendChild(s);let l=n.slice(0,14),u=l.length,d=document.createElementNS(`http://www.w3.org/2000/svg`,`g`),f=document.createElementNS(`http://www.w3.org/2000/svg`,`g`);if(l.forEach((e,t)=>{let n=2*Math.PI*t/u-Math.PI/2,i=250+180*Math.cos(n),a=150+100*Math.sin(n),o=document.createElementNS(`http://www.w3.org/2000/svg`,`line`);o.setAttribute(`x1`,250),o.setAttribute(`y1`,150),o.setAttribute(`x2`,i),o.setAttribute(`y2`,a);let s=`#64748B`,c=`none`;e.type===`Hydrogen Bond`?(s=`#38BDF8`,c=`4 3`):e.type===`Salt Bridge`?s=`#22C55E`:e.type===`Metal Coordination`?s=`#EF4444`:c=`2 2`,o.setAttribute(`stroke`,s),o.setAttribute(`stroke-width`,`1.75`),c!==`none`&&o.setAttribute(`stroke-dasharray`,c),d.appendChild(o);let l=(250+i)/2,p=(150+a)/2,m=document.createElementNS(`http://www.w3.org/2000/svg`,`text`);m.setAttribute(`x`,l),m.setAttribute(`y`,p),m.setAttribute(`text-anchor`,`middle`),m.setAttribute(`fill`,`#94A3B8`),m.setAttribute(`font-family`,`sans-serif`),m.setAttribute(`font-size`,`9`);let h=typeof e.distance==`number`&&Number.isFinite(e.distance)?`${e.distance.toFixed(1)}Å`:`--`;m.textContent=h,d.appendChild(m);let g=e.resn||e.residue||`RES`,_=document.createElementNS(`http://www.w3.org/2000/svg`,`g`);_.setAttribute(`class`,`cursor-pointer group svg-contact-node focus:outline-none`),_.dataset.resi=String(e.resi??``),_.setAttribute(`role`,`button`),_.setAttribute(`tabindex`,`0`),_.setAttribute(`aria-label`,`${g} ${e.resi??``} (${e.type||`contact`}, ${h})`);let v=document.createElementNS(`http://www.w3.org/2000/svg`,`circle`);v.setAttribute(`cx`,i),v.setAttribute(`cy`,a),v.setAttribute(`r`,`20`),v.setAttribute(`fill`,`#1E293B`),v.setAttribute(`stroke`,s),v.setAttribute(`stroke-width`,`2`),v.setAttribute(`class`,`transition-all [transform-box:fill-box] origin-center group-hover:scale-110 group-focus:scale-110 group-hover:stroke-amber-400 group-focus:stroke-amber-400`);let y=document.createElementNS(`http://www.w3.org/2000/svg`,`text`);y.setAttribute(`x`,i),y.setAttribute(`y`,a+3),y.setAttribute(`text-anchor`,`middle`),y.setAttribute(`fill`,`#F9FAFB`),y.setAttribute(`font-family`,`monospace`),y.setAttribute(`font-size`,`9`),y.setAttribute(`font-weight`,`600`),y.textContent=`${g}${e.resi}`,_.appendChild(v),_.appendChild(y),typeof r==`function`&&(_.addEventListener(`click`,()=>r(e)),_.addEventListener(`keydown`,t=>{(t.key===`Enter`||t.key===` `)&&(t.preventDefault(),r(e))})),f.appendChild(_)}),i.appendChild(d),i.appendChild(a),i.appendChild(f),e.appendChild(i),n.length>14){let t=document.createElement(`span`);t.className=`block font-body-sm text-[11px] text-muted mt-1`,t.textContent=`Showing closest 14 of ${n.length} contacts in 2D map — see all ${n.length} in the table below.`,e.appendChild(t)}}var as={chain:{label:`Chain / Structure Identity`,gradient:`linear-gradient(90deg,#8B5CF6,#06B6D4,#EC4899,#A3E635,#FB923C)`,low:`Chain A`,high:`Chain N`},secondary:{label:`Secondary Structure`,gradient:`linear-gradient(90deg,#FF0080,#FFC800,#FFFFFF)`,low:`Helix`,high:`Sheet / Loop`},spectrum:{label:`Sequence Rainbow (N→C)`,gradient:`linear-gradient(90deg,#3B82F6,#22C55E,#EAB308,#EF4444)`,low:`Start (N)`,high:`End (C)`},element:{label:`Chemical Elements (CPK)`,gradient:`linear-gradient(90deg,#9CA3AF,#3B82F6,#EF4444,#EAB308)`,low:`C / N`,high:`O / S`},hydrophobicity:{label:`Water-Loving vs Water-Shy`,gradient:`linear-gradient(90deg,#06B6D4 0%,#06B6D4 48%,#EAB308 52%,#EAB308 100%)`,low:`Water-Loving`,high:`Greasy Core`},charge:{label:`Electric Charge`,gradient:`linear-gradient(90deg,#EF4444,#94A3B8,#3B82F6)`,low:`Negative (−)`,high:`Positive (+)`},bfactor:{label:`Atomic Motion (B-factor)`,gradient:`linear-gradient(90deg,#3B82F6,#F8FAFC,#EF4444)`,low:`Rigid`,high:`Wiggly`},confidence:{label:`AI Confidence (pLDDT)`,gradient:`linear-gradient(90deg,#EF4444,#EAB308,#22C55E,#3B82F6)`,low:`Uncertain`,high:`Very Sure`},flexibility:{label:`Predicted Wiggle (GNM)`,gradient:`linear-gradient(90deg,#22C55E,#B23A3A)`,low:`Stiff Core`,high:`Flexible Loop`},missense:{label:`Mutation Sensitivity`,gradient:`linear-gradient(90deg,#22C55E,#B23A3A)`,low:`Safe to Swap`,high:`Disease-Sensitive`},domain:{label:`Functional Domains (InterPro)`,gradient:`linear-gradient(90deg,#38BDF8,#F472B6,#84CC16,#A78BFA)`,low:`Domain 1`,high:`Domain N`},disorder:{label:`Intrinsic Disorder (MobiDB)`,gradient:`linear-gradient(90deg,#22C55E,#B23A3A)`,low:`Folded`,high:`Unstructured`},"pae-domains":{label:`Rigid AI Blocks (PAE)`,gradient:`linear-gradient(90deg,#38BDF8,#F472B6,#84CC16)`,low:`Block 1`,high:`Block N`},"clinical-variants":{label:`Clinical Variants (ClinVar)`,gradient:`linear-gradient(90deg,#10B981,#F59E0B,#EF4444)`,low:`Benign`,high:`Pathogenic`}};function os(e,t,n=0,r=0){if(!e)return;let i=as[t]||as.chain,a=I(),o=n>0?da(r,n):null;e.innerHTML=``;let s=document.createElement(`div`);s.className=`flex flex-col gap-1`;let c=document.createElement(`span`);c.className=`font-label-sm text-[10px] text-secondary uppercase tracking-wider`,c.textContent=i.label;let l=document.createElement(`div`);l.className=`flex items-center gap-1.5`;let u=document.createElement(`span`);u.className=`font-mono text-[10px] text-muted`,u.textContent=i.low;let d=document.createElement(`div`);d.className=`h-1.5 w-20 rounded-full border border-border-subtle`,d.style.background=i.gradient;let f=document.createElement(`span`);if(f.className=`font-mono text-[10px] text-muted`,f.textContent=i.high,l.appendChild(u),l.appendChild(d),l.appendChild(f),s.appendChild(c),s.appendChild(l),o){let e=document.createElement(`span`);e.className=`font-body-sm text-[10px] text-muted pt-0.5 border-t border-border-subtle`,e.textContent=a===`explorer`?`Tiny scale: ${o.analogy}`:`${n.toLocaleString(`en-US`)} atoms · ${o.headline}`,e.title=o.analogy,s.appendChild(e)}e.appendChild(s)}async function ss(e,{pdbId:t,atom:n,mutant:r,onFetchClinvar:i}){if(e){e.textContent=`Checking human ClinVar medical records…`;try{let a=await i(t,n.chain,n.resi,r),o=a?.clinvar?.clinical_significance,s=a?.gene||``;o?(e.textContent=`ClinVar (${s||t}): ${o}`,e.className=`text-[10px] text-accent mt-1 font-mono font-semibold`):e.textContent=s?`Gene ${s}: No documented human ClinVar disease entry for this exact swap.`:`Biophysical simulation (no external ClinVar record linked).`}catch{e.textContent=`Biophysical simulation active.`}}}function cs(e,{atom:t,pdbId:n,isPlddt:r,onClose:i,onFetchClinvar:a}){if(!e||!t)return;let o=I(),s=z(t.resn),c=s?`${s.name} (${s.three} / ${s.letter}) · #${t.resi}`:`${t.resn||`HET`} #${t.resi??`?`}`,l=t.chain?`Chain ${t.chain}`:`Model`,u=function(e,t){return e?t?`pLDDT ${e}`:`B-factor ${e}`:null}(typeof t.b==`number`?t.b.toFixed(1):null,r),d=s?s.kidRole:`Atom ${t.atom||t.elem||``} at (${t.x?.toFixed?.(1)??0}, ${t.y?.toFixed?.(1)??0}, ${t.z?.toFixed?.(1)??0})`;e.classList.remove(`hidden`),e.innerHTML=`
        <div class="flex items-start justify-between gap-2">
            <div class="flex flex-col gap-0.5">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-label-md text-label-md font-semibold text-primary">${j(c)}</span>
                    <span class="px-1.5 py-0.5 rounded bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary">${j(l)}</span>
                    ${s?`<span class="px-1.5 py-0.5 rounded bg-accent-muted text-accent font-mono text-[10px]">${j(s.group)}</span>`:``}
                    ${u?`<span class="px-1.5 py-0.5 rounded bg-surface-raised border border-border-subtle font-mono text-[10px] text-muted">${j(u)}</span>`:``}
                </div>
                <span class="font-body-sm text-[11px] text-secondary">${j(d)}</span>
            </div>
            <button type="button" id="inspect-card-close-btn" class="text-secondary hover:text-primary shrink-0" aria-label="Close inspector">
                <span class="material-symbols-outlined text-[16px]">close</span>
            </button>
        </div>
        ${s?`
        <div class="pt-2 mt-1 border-t border-border-subtle flex flex-col gap-1.5">
            <span class="font-label-sm text-[10px] uppercase tracking-wider text-accent flex items-center gap-1">
                <span class="material-symbols-outlined text-[13px]">science</span>
                ${o===`explorer`?`Break-a-Protein Playground: Swap this brick!`:`Test Amino-Acid Substitution`}
            </span>
            <div class="flex flex-wrap gap-1">
                ${to.map(e=>`
                    <button type="button" data-swap="${e.key}" class="inspect-swap-btn px-2 py-1 rounded bg-surface-raised border border-border-subtle hover:border-accent text-[10px] font-label-sm text-secondary hover:text-primary transition-colors inline-flex items-center gap-1">
                        <span class="material-symbols-outlined text-[12px] text-accent">${e.icon}</span>
                        <span>${j(o===`explorer`?e.explorerLabel:e.label)}</span>
                    </button>
                `).join(``)}
            </div>
            <div id="inspect-swap-verdict" class="hidden p-2 rounded bg-surface-raised border border-border-subtle text-[11px] leading-snug"></div>
        </div>
        `:``}
    `,e.querySelector(`#inspect-card-close-btn`)?.addEventListener(`click`,()=>{e.classList.add(`hidden`),e.innerHTML=``,i?.()}),e.querySelectorAll(`.inspect-swap-btn`).forEach(r=>{r.addEventListener(`click`,()=>{var i;let o=r.dataset.swap,s=e.querySelector(`#inspect-swap-verdict`),c=s?ao(t.resn,o):null;if(!c||!s)return;let l=(i=c.severity)===`broken`?`text-error`:i===`wobbly`?`text-warning`:`text-success`,u=function(e,t){return t===`explorer`?e.explorerText:t===`researcher`?e.researcherText:e.studentText}(c,I());s.classList.remove(`hidden`),s.innerHTML=`
                <div class="font-semibold ${l} mb-0.5">${j(c.badge)}</div>
                <div class="text-secondary">${j(u)}</div>
                <div id="inspect-clinvar-line" class="text-[10px] text-muted mt-1 font-mono"></div>
            `;let d=s.querySelector(`#inspect-clinvar-line`);!c.sameResidue&&n&&t.chain&&typeof t.resi==`number`&&a?ss(d,{pdbId:n,atom:t,mutant:o,onFetchClinvar:a}):d&&!c.sameResidue&&(d.textContent=`Biophysical property simulation (no chain-linked ClinVar record).`)})})}function ls(e,{tour:t,chapterIndex:n,onStepChange:r,onExit:i}){if(!e||!t)return;let a=t.chapters[n]||t.chapters[0],o=I(),s=n<=0,c=n>=t.chapters.length-1;e.classList.remove(`hidden`),e.innerHTML=`
        <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px] text-accent">${j(t.icon||`auto_stories`)}</span>
                <span class="font-label-sm text-[11px] uppercase tracking-wider text-accent font-semibold">${j(t.title)}</span>
            </div>
            <button type="button" id="story-tour-close-btn" class="text-secondary hover:text-primary text-[11px] inline-flex items-center gap-0.5" aria-label="Exit story tour">
                <span class="material-symbols-outlined text-[15px]">close</span>
            </button>
        </div>
        <div class="font-label-md text-label-md font-semibold text-primary">${j(a.title)}</div>
        <p class="font-body-sm text-[12px] text-primary leading-relaxed">${j(a.kidStory)}</p>
        <details class="group" ${o===`researcher`?`open`:``}>
            <summary class="cursor-pointer select-none font-mono text-[10px] text-secondary hover:text-accent list-none [&::-webkit-details-marker]:hidden inline-flex items-center gap-1">
                <span class="material-symbols-outlined text-[13px] transition-transform group-open:rotate-90">chevron_right</span>
                <span>Science Deep Dive</span>
            </summary>
            <p class="font-body-sm text-[11px] text-secondary mt-1 pl-3 border-l border-accent/40 leading-snug">${j(a.deepDive)}</p>
        </details>
        <div class="flex items-center justify-between pt-1.5 border-t border-border-subtle">
            <span class="font-mono text-[10px] text-muted">Step ${n+1} of ${t.chapters.length}</span>
            <div class="flex items-center gap-1.5">
                <button type="button" id="story-tour-prev-btn" ${s?`disabled`:``} class="px-2.5 py-1 rounded bg-surface-raised border border-border-subtle text-[11px] font-label-sm text-secondary hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed">Prev</button>
                <button type="button" id="story-tour-next-btn" class="px-2.5 py-1 rounded bg-accent text-bg text-[11px] font-label-sm font-semibold hover:opacity-90">${c?`Finish`:`Next →`}</button>
            </div>
        </div>
    `,e.querySelector(`#story-tour-close-btn`)?.addEventListener(`click`,()=>{e.classList.add(`hidden`),e.innerHTML=``,i&&i()}),e.querySelector(`#story-tour-prev-btn`)?.addEventListener(`click`,()=>{!s&&r&&r(n-1)}),e.querySelector(`#story-tour-next-btn`)?.addEventListener(`click`,()=>{c?(e.classList.add(`hidden`),e.innerHTML=``,i&&i()):r&&r(n+1)})}var us=`structscope-toast-container`,ds={info:{border:`border-border`,icon:`info`,iconColor:`text-accent`},success:{border:`border-success/40`,icon:`check_circle`,iconColor:`text-success`},warning:{border:`border-warning/40`,icon:`warning`,iconColor:`text-warning`},error:{border:`border-error/40`,icon:`error`,iconColor:`text-error`}};function W(e,t=`info`,n=4500){if(!e||typeof document>`u`)return null;let r=function(){let e=document.getElementById(us);return e||(e=document.createElement(`div`),e.id=us,e.setAttribute(`aria-live`,`polite`),e.className=`fixed bottom-4 left-4 right-4 sm:left-auto z-[120] flex flex-col gap-2 sm:max-w-sm pointer-events-none`,document.body.appendChild(e)),e}(),i=ds[t]||ds.info,a=document.createElement(`div`);a.setAttribute(`role`,t===`error`?`alert`:`status`),a.className=`pointer-events-auto flex items-start gap-2.5 p-3 rounded-lg bg-surface border ${i.border} shadow-panel text-primary font-body-sm text-body-sm transition-opacity duration-200`;let o=document.createElement(`span`);o.className=`material-symbols-outlined text-[18px] ${i.iconColor} shrink-0 mt-0.5`,o.textContent=i.icon;let s=document.createElement(`span`);s.className=`flex-1 leading-snug break-words`,s.textContent=String(e);let c=document.createElement(`button`);c.type=`button`,c.setAttribute(`aria-label`,`Dismiss notification`),c.className=`text-secondary hover:text-primary shrink-0`;let l=document.createElement(`span`);l.className=`material-symbols-outlined text-[16px]`,l.textContent=`close`,c.appendChild(l);let u=()=>{a.remove()};return c.addEventListener(`click`,u),a.appendChild(o),a.appendChild(s),a.appendChild(c),r.appendChild(a),n>0&&setTimeout(u,n),a}function ec({title:e=`Confirm Action`,message:t=`Are you sure you want to continue?`,confirmLabel:n=`Confirm`,cancelLabel:r=`Cancel`,danger:i=!1}={}){return typeof document>`u`?Promise.resolve(!0):new Promise(a=>{let o=document.getElementById(`structscope-confirm-modal`);o&&o.remove();let s=document.createElement(`div`);s.id=`structscope-confirm-modal`,s.className=`fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm`;let c=document.createElement(`div`);c.setAttribute(`role`,`dialog`),c.setAttribute(`aria-modal`,`true`),c.className=`w-full max-w-md rounded-xl bg-surface border border-border shadow-2xl p-5 flex flex-col gap-4`;let l=document.createElement(`h3`);l.className=`font-headline-sm text-headline-sm font-bold text-primary`,l.textContent=e;let u=document.createElement(`p`);u.className=`font-body-sm text-body-sm text-secondary leading-relaxed`,u.textContent=t;let d=document.createElement(`div`);d.className=`flex justify-end gap-2.5 pt-2 border-t border-border-subtle`;let f=document.createElement(`button`);f.type=`button`,f.id=`confirm-modal-cancel-btn`,f.className=`btn-secondary px-3.5 py-1.5 rounded-md font-label-md text-label-md`,f.textContent=r;let p=document.createElement(`button`);p.type=`button`,p.id=`confirm-modal-accept-btn`,p.className=i?`px-3.5 py-1.5 rounded-md font-label-md text-label-md bg-error text-white hover:opacity-90 transition-opacity`:`btn-primary px-3.5 py-1.5 rounded-md font-label-md text-label-md`,p.textContent=n;let m=document.activeElement,h=e=>{document.removeEventListener(`keydown`,g),s.remove(),m?.focus?.(),a(e)},g=e=>{e.key===`Escape`&&(e.preventDefault(),h(!1))};document.addEventListener(`keydown`,g),f.addEventListener(`click`,()=>h(!1)),p.addEventListener(`click`,()=>h(!0)),s.addEventListener(`click`,e=>{e.target===s&&h(!1)}),d.appendChild(f),d.appendChild(p),c.appendChild(l),c.appendChild(u),c.appendChild(d),s.appendChild(c),document.body.appendChild(s),i?f.focus():p.focus()})}var tc=[`#8B5CF6`,`#06B6D4`,`#EC4899`,`#A3E635`,`#FB923C`,`#2DD4BF`,`#38BDF8`,`#F472B6`];function G(e){return tc[e%tc.length]}var nc=[{key:`cartoon`,label:`Cartoon`},{key:`stick`,label:`Stick`},{key:`ballstick`,label:`Ball & Stick`},{key:`sphere`,label:`Sphere`},{key:`line`,label:`Line`},{key:`cross`,label:`Cross / Wire`}],rc=[{key:`chain`,label:`Chain identity`,group:`General`,title:`Colors each structure or chain a distinct color - always available.`},{key:`secondary`,label:`Secondary structure`,group:`General`,title:`Colors by backbone secondary structure (helix/sheet/coil) - always available.`},{key:`spectrum`,label:`Spectrum (N→C)`,group:`General`,title:`Colors along a rainbow gradient from N-terminus to C-terminus - always available.`},{key:`element`,label:`Element (CPK)`,group:`General`,title:`Standard chemical element coloring (carbon, nitrogen, oxygen, sulfur).`},{key:`hydrophobicity`,label:`Hydrophobicity (Water-shy)`,group:`Physicochemical`,title:`Kyte-Doolittle scale: warm greasy core vs cool water-loving surface.`},{key:`charge`,label:`Electrostatics / Charge`,group:`Physicochemical`,title:`Colors positively charged (blue), negatively charged (red), and neutral residues.`},{key:`bfactor`,label:`Thermal B-factor`,group:`Physicochemical`,title:`Colors atoms by crystallographic mobility / temperature factor.`},{key:`confidence`,label:`pLDDT Confidence`,group:`Prediction-derived`,title:`Requires an AlphaFold- or ESM Atlas-sourced structure in the run.`},{key:`pae-domains`,label:`PAE-derived domains`,group:`Prediction-derived`,title:`Requires an AlphaFold-sourced structure in the run (needs its real PAE matrix).`},{key:`flexibility`,label:`Predicted flexibility (GNM)`,group:`Prediction-derived`,title:`Real-time Gaussian Network Model prediction computed from the structure's coordinates.`},{key:`missense`,label:`Mutation tolerance (AlphaMissense)`,group:`External annotation`,title:`Requires a resolvable UniProt accession for the structure.`},{key:`domain`,label:`InterPro domains`,group:`External annotation`,title:`Requires a resolvable UniProt accession for the structure.`},{key:`disorder`,label:`Sequence disorder (MobiDB)`,group:`External annotation`,title:`Requires a resolvable UniProt accession for the structure.`},{key:`clinical-variants`,label:`Clinical variants (ClinVar)`,group:`External annotation`,title:`Colors documented human clinical variants: Pathogenic (crimson), VUS (amber), Benign (emerald).`}],ic=[`#38BDF8`,`#F472B6`,`#84CC16`,`#A78BFA`,`#FB7185`,`#2DD4BF`,`#FBBF24`,`#60A5FA`];function ac(e){return ic[e%ic.length]}var K=`#F59E0B`,oc=18e3,sc=25e3,cc=class{element=null;viewer=null;currentRunId=null;isSurfaceVisible=!1;surfaceType=`SAS`;surfaceOpacity=.45;surfaceColorMode=`white`;structures=[];singleModelChains=[];hiddenKeys=new Set;rmsdDf=null;defaultStyle=`cartoon`;currentStyle=`cartoon`;currentColorScheme=`chain`;showHetatms=!0;showWaters=!1;fastBackboneMode=!1;_autoFastBackbone=!1;_loadToken=0;_loadAbortController=null;canvasBg=`#050608`;hudHidden=!1;isOrthographic=!1;pinMeasurements=!1;loadedAtomCount=0;loadedResidueCount=0;_initialCameraView=null;missenseScoresByPdbId={};domainColorsByPdbId={};disorderScoresByPdbId={};flexibilityScoresByPdbId={};paeDomainColorsByPdbId={};clinicalVariantTiersByPdbId={};interactionMode=`inspect`;inspectLabelHandle=null;lastInspectedAtom=null;measurePoints=[];measureHandles=[];isSpinning=!1;isMorphing=!1;activeTour=null;activeTourStep=0;constructor(e={}){this.onAtomSelect=e.onAtomSelect||null,this.onQuickPreviewPdb=e.onQuickPreviewPdb||null,this.onFetchClinvar=e.onFetchClinvar||null,this._unsubscribeMode=L(()=>{this._refreshColorLegend(),this.lastInspectedAtom&&this._renderInspectorOverlay(this.lastInspectedAtom),this.activeTour&&this._renderTourOverlay()})}render(){let e=document.createElement(`div`);return e.className=`flex-1 panel-raised shadow-panel rounded-lg flex flex-col overflow-visible relative [&:fullscreen]:rounded-none [&:fullscreen]:overflow-hidden`,e.innerHTML=`
            <!-- Viewport Header -->
            <div id="viewer-toolbar" class="relative z-40 px-3.5 py-2.5 border-b border-border flex flex-col gap-1.5 bg-surface rounded-t-lg">
                <div class="flex flex-wrap justify-between items-center gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <h3 id="viewer-title-heading" class="font-body-md text-body-sm font-semibold text-primary truncate">3D Molecular Viewer</h3>
                        <span id="viewer-mode-badge" class="px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider bg-surface-raised border border-border-subtle text-secondary shrink-0" title="Click any residue on the 3D model to inspect it">Inspect mode</span>
                    </div>
                    <div class="flex gap-1 items-center flex-wrap">
                        <details id="viewer-style-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Representation Style" aria-label="Representation Style">
                                <span class="material-symbols-outlined text-[15px]">view_in_ar</span>
                                <span class="font-label-sm text-[11px]" id="viewer-style-label">Style</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute left-0 top-full mt-1 z-50 bg-surface border border-border rounded-md shadow-panel p-1 flex flex-col gap-0.5 min-w-[145px]">
                                ${nc.map(e=>`
                                    <button data-style="${e.key}" class="viewer-style-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors">${e.label}</button>
                                `).join(``)}
                            </div>
                        </details>
                        <details id="viewer-colorscheme-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Color Scheme" aria-label="Color Scheme">
                                <span class="material-symbols-outlined text-[15px]">palette</span>
                                <span class="font-label-sm text-[11px]" id="viewer-color-label">Color</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute left-0 lg:left-auto lg:right-0 top-full mt-1 z-50 bg-surface border border-border rounded-md shadow-panel p-1 flex flex-col gap-0.5 min-w-[235px] max-w-[calc(100vw-2rem)] max-h-[65vh] overflow-y-auto">
                                ${(()=>{let e=null;return rc.map(t=>{let n=t.group===e?``:`<span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider px-2 pt-1.5 pb-0.5 ${e===null?``:`mt-1 border-t border-border-subtle`}">${t.group}</span>`;return e=t.group,`
                                    ${n}
                                    <button data-scheme="${t.key}" title="${t.title}" class="viewer-colorscheme-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary" ${t.key===`confidence`?`disabled`:``}>${t.label}</button>
                                `}).join(``)})()}
                            </div>
                        </details>
                        <button id="btn-toggle-surface" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Toggle Molecular Surface" aria-label="Toggle Surface">
                            <span class="material-symbols-outlined text-[15px]">blur_on</span>
                            <span class="font-label-sm text-[11px]">Surface</span>
                        </button>
                        <details id="viewer-studio-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Scene Layers, Slice Clipping &amp; Publication Figure Studio" aria-label="3D Studio Tools">
                                <span class="material-symbols-outlined text-[15px]">tune</span>
                                <span class="font-label-sm text-[11px]">Studio</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute right-0 top-full mt-1 z-50 bg-surface border border-border rounded-lg shadow-panel p-3 flex flex-col gap-3 w-[275px] max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto text-[11px]">
                                <div class="flex flex-col gap-1.5">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Molecular Layers</span>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Show bound ligands / drugs</span>
                                        <input id="chk-show-hetatms" type="checkbox" checked class="accent-accent"/>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Show water molecules (HOH)</span>
                                        <input id="chk-show-waters" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary" title="Renders C-alpha trace only for smooth FPS on giant complexes">
                                        <span>Fast backbone trace (large files)</span>
                                        <input id="chk-fast-backbone" type="checkbox" class="accent-accent"/>
                                    </label>
                                </div>
                                <div class="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Surface &amp; Pocket Slice</span>
                                    <div class="grid grid-cols-2 gap-1.5">
                                        <select id="select-surface-type" aria-label="Surface calculation type" class="bg-surface-raised border border-border-subtle rounded px-1.5 py-1 text-primary font-mono text-[11px]">
                                            <option value="SAS">SAS (Solvent)</option>
                                            <option value="SES">SES (Molecular)</option>
                                            <option value="VDW">VDW (Fast)</option>
                                        </select>
                                        <select id="select-surface-color" aria-label="Surface coloring mode" class="bg-surface-raised border border-border-subtle rounded px-1.5 py-1 text-primary font-mono text-[11px]">
                                            <option value="white">Translucent White</option>
                                            <option value="hydrophobicity">Hydrophobicity</option>
                                            <option value="charge">Electrostatics</option>
                                        </select>
                                    </div>
                                    <label class="flex flex-col gap-0.5 text-secondary">
                                        <span class="flex justify-between"><span>Surface opacity</span><span id="label-surface-opacity" class="font-mono">45%</span></span>
                                        <input id="slider-surface-opacity" type="range" min="15" max="95" value="45" class="w-full accent-accent"/>
                                    </label>
                                    <label class="flex flex-col gap-0.5 text-secondary">
                                        <span class="flex justify-between"><span>Front slice (clip inside)</span><span id="label-slab-clip" class="font-mono">Off</span></span>
                                        <input id="slider-slab-clip" type="range" min="0" max="80" value="0" class="w-full accent-accent"/>
                                    </label>
                                </div>
                                <div class="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Camera &amp; Measurements</span>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Orthographic projection</span>
                                        <input id="chk-ortho-camera" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Pin multiple measurements</span>
                                        <input id="chk-pin-measurements" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <div class="flex gap-1.5">
                                        <button type="button" id="btn-zoom-in" class="btn-secondary flex-1 py-1 rounded text-[11px]">Zoom +</button>
                                        <button type="button" id="btn-zoom-out" class="btn-secondary flex-1 py-1 rounded text-[11px]">Zoom −</button>
                                        <button type="button" id="btn-clear-annotations" class="btn-secondary flex-1 py-1 rounded text-[11px]" title="Clear all labels, measurements &amp; highlights">Clear</button>
                                    </div>
                                </div>
                                <div class="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Publication Figure Studio</span>
                                    <label class="flex items-center justify-between text-primary">
                                        <span>Canvas theme</span>
                                        <select id="select-canvas-bg" aria-label="Canvas background color" class="bg-surface-raised border border-border-subtle rounded px-1.5 py-1 text-primary font-mono text-[11px]">
                                            <option value="#050608">Dark Obsidian</option>
                                            <option value="#FFFFFF">Paper White</option>
                                            <option value="#1E293B">Presentation Slate</option>
                                        </select>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Hide HUD overlays</span>
                                        <input id="chk-hide-hud" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <button type="button" id="btn-screenshot-hidpi" class="btn-primary py-1.5 px-2.5 rounded font-label-sm text-[11px] flex items-center justify-center gap-1">
                                        <span class="material-symbols-outlined text-[14px]">high_quality</span>
                                        <span>Export 2× Publication PNG</span>
                                    </button>
                                </div>
                            </div>
                        </details>
                    </div>
                </div>
                <div class="flex flex-wrap justify-between gap-1.5 items-center pt-1.5 border-t border-border-subtle">
                    <div class="flex items-center gap-0.5">
                        <button id="btn-toggle-measure" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Toggle Measurement Mode (M)" aria-label="Toggle Measurement Mode">
                            <span class="material-symbols-outlined text-[15px]">straighten</span>
                            <span class="font-label-sm text-[11px]">Measure</span>
                        </button>
                        <button id="btn-toggle-morph" disabled class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary flex items-center gap-1" title="Play Morph Animation (2-structure alignments only)" aria-label="Play Morph Animation">
                            <span class="material-symbols-outlined text-[15px]">movie</span>
                            <span class="font-label-sm text-[11px]">Morph</span>
                        </button>
                        <button id="btn-toggle-spin" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Toggle Auto-Spin (S)" aria-label="Toggle Auto-Spin">
                            <span class="material-symbols-outlined text-[15px]">autorenew</span>
                            <span class="font-label-sm text-[11px]">Spin</span>
                        </button>
                    </div>
                    <div class="flex items-center gap-0.5">
                        <button id="btn-reset-view" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Reset View, Highlights &amp; Center (R)" aria-label="Reset View">
                            <span class="material-symbols-outlined text-[15px]">center_focus_strong</span>
                            <span class="font-label-sm text-[11px]">Reset</span>
                        </button>
                        <details id="viewer-camera-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Camera Orientation Presets" aria-label="Camera Orientation Presets">
                                <span class="material-symbols-outlined text-[15px]">videocam</span>
                                <span class="font-label-sm text-[11px]">Camera</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute right-0 top-full mt-1 z-50 bg-surface border border-border rounded-md shadow-panel p-1 flex flex-col gap-0.5 min-w-[145px]">
                                <button data-camera-preset="front" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Front (Default)</span>
                                    <span class="font-mono text-[10px] text-muted">+Z</span>
                                </button>
                                <button data-camera-preset="back" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Back</span>
                                    <span class="font-mono text-[10px] text-muted">180° Y</span>
                                </button>
                                <button data-camera-preset="top" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Top</span>
                                    <span class="font-mono text-[10px] text-muted">90° X</span>
                                </button>
                                <button data-camera-preset="bottom" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Bottom</span>
                                    <span class="font-mono text-[10px] text-muted">-90° X</span>
                                </button>
                                <button data-camera-preset="side" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Side</span>
                                    <span class="font-mono text-[10px] text-muted">90° Y</span>
                                </button>
                                <div class="w-full h-px bg-border-subtle my-0.5"></div>
                                <button data-camera-preset="center" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Center &amp; Fit</span>
                                    <span class="font-mono text-[10px] text-muted">Fit</span>
                                </button>
                            </div>
                        </details>
                        <button id="btn-screenshot" class="px-1.5 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Download Screenshot (PNG)" aria-label="Download Screenshot (PNG)">
                            <span class="material-symbols-outlined text-[15px]">photo_camera</span>
                            <span class="font-label-sm text-[11px]">PNG</span>
                        </button>
                        <div class="h-4 w-px bg-border-subtle mx-0.5" aria-hidden="true"></div>
                        <button id="btn-download-pdb" disabled class="px-1.5 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary flex items-center gap-1" title="Download Active Structure / Superimposed PDB" aria-label="Download Structure PDB">
                            <span class="material-symbols-outlined text-[15px]">download_for_offline</span>
                            <span class="font-label-sm text-[11px]">PDB</span>
                        </button>
                        <button id="btn-download-zip" disabled class="px-1.5 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary flex items-center gap-1" title="Download Complete Alignment Bundle (ZIP)" aria-label="Download Complete Alignment Bundle (ZIP)">
                            <span class="material-symbols-outlined text-[15px]">folder_zip</span>
                            <span class="font-label-sm text-[11px]">ZIP</span>
                        </button>
                        <button id="btn-toggle-fullscreen" class="p-1.5 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center" title="Toggle Fullscreen (F)" aria-label="Toggle Fullscreen">
                            <span class="material-symbols-outlined text-[15px]">fullscreen</span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- 3D Canvas Area -->
            <div id="3d-canvas-container" class="flex-grow relative z-10 bg-bg overflow-hidden min-h-[280px] rounded-b-lg">
                <div id="viewer-canvas-3dmol" class="w-full h-full absolute inset-0 z-0"></div>

                <!-- Loading indicator for single or superimposed 3D loads -->
                <div id="viewer-loading-overlay" role="status" aria-live="polite" class="hidden absolute inset-0 z-20 items-center justify-center bg-bg/70 backdrop-blur-xs pointer-events-none">
                    <div class="px-4 py-2.5 rounded-lg bg-surface border border-border shadow-panel flex items-center gap-2 text-body-sm text-primary">
                        <span class="animate-spin material-symbols-outlined text-[18px] text-accent">sync</span>
                        <span id="viewer-loading-text">Loading 3D coordinates…</span>
                    </div>
                </div>

                <!-- Inline error + retry state so failed fetches never leave a blank black void -->
                <div id="viewer-error-banner" role="alert" aria-live="assertive" class="hidden absolute inset-x-6 top-1/2 -translate-y-1/2 z-20 p-4 rounded-lg bg-surface border border-error/40 shadow-panel flex-col items-center text-center gap-2">
                    <span class="material-symbols-outlined text-[22px] text-error">error</span>
                    <span id="viewer-error-text" class="font-body-sm text-body-sm text-primary">Failed to load 3D structure.</span>
                    <button type="button" id="viewer-retry-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm">Retry Load</button>
                </div>

                <!-- Placeholder shown before any structure is loaded -->
                <div id="ambient-placeholder" class="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none z-5 px-8 text-center">
                    <span class="material-symbols-outlined text-[28px] text-muted">deployed_code</span>
                    <span class="font-body-sm text-body-sm text-muted max-w-xs">Add 1 structure to explore in 3D right away, or 2+ structures to run a 3D superposition</span>
                    <div id="ambient-quick-samples" class="flex flex-wrap justify-center gap-1.5 pointer-events-auto">
                        <button type="button" data-sample-pdb="1EMA" class="ambient-sample-btn px-2.5 py-1 rounded-full bg-surface border border-border-subtle hover:border-accent text-[11px] font-label-sm text-secondary hover:text-primary transition-colors">Glowing Jellyfish (1EMA)</button>
                        <button type="button" data-sample-pdb="4HHB" class="ambient-sample-btn px-2.5 py-1 rounded-full bg-surface border border-border-subtle hover:border-accent text-[11px] font-label-sm text-secondary hover:text-primary transition-colors">Hemoglobin (4HHB)</button>
                        <button type="button" data-sample-pdb="3RFM" class="ambient-sample-btn px-2.5 py-1 rounded-full bg-surface border border-border-subtle hover:border-accent text-[11px] font-label-sm text-secondary hover:text-primary transition-colors">Caffeine Receptor (3RFM)</button>
                    </div>
                </div>

                <!-- HUD: dynamic per-structure / per-chain legend with visibility toggles -->
                <div id="hud-structure-legend" class="viewer-hud-panel hidden absolute top-3 left-3 bg-surface/95 border border-border px-2.5 py-1.5 rounded-md flex flex-col gap-1 z-10 max-w-[235px] max-h-[195px] overflow-y-auto"></div>

                <!-- HUD: RMSD readout (aligned multi-structure state only) -->
                <div id="hud-rmsd-container" class="viewer-hud-panel hidden absolute top-3 right-3 bg-surface/95 border border-border px-3 py-2 rounded-md flex flex-col items-end z-10 font-mono max-h-[200px] overflow-y-auto"></div>

                <!-- HUD: Color scale & molecular size legend (bottom-left) -->
                <div id="hud-color-legend" class="viewer-hud-panel hidden absolute bottom-3 left-3 bg-surface/90 border border-border-subtle px-2.5 py-1.5 rounded-md z-10 max-w-[235px]"></div>
            </div>

            <!-- Docked Story Tour / Residue Inspector Drawer (below canvas so 3D protein & HUD stay unobstructed) -->
            <div id="viewer-bottom-drawer" class="relative z-20 shrink-0 rounded-b-lg">
                <div id="hud-story-tour" class="hidden bg-surface border-t border-accent/40 p-3.5 rounded-b-lg flex flex-col gap-2 max-h-[245px] overflow-y-auto"></div>
                <div id="hud-inspect-card" class="hidden bg-surface border-t border-border p-3 rounded-b-lg flex flex-col gap-1.5 max-h-[245px] overflow-y-auto"></div>
            </div>
        `,this.element=e,this.setupEventListeners(),this._renderEmptyHUD(),this._updateStylePickerUI(),this._updateColorSchemePopoverUI(),e}init3Dmol(){let e=this.element.querySelector(`#viewer-canvas-3dmol`);if(e){e.innerHTML=``;try{this.viewer=$3Dmol.createViewer(e,{defaultcolors:$3Dmol.rasmolElementColors,preserveDrawingBuffer:!0}),this.viewer.setBackgroundColor(this.canvasBg)}catch(t){console.error(`3D viewer failed to initialize (3Dmol.js may not have loaded):`,t),this.viewer=null,e.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm text-center px-4">3D viewer failed to load — check your connection and reload the page.</div>`;return}this._onWindowResize=()=>{this.viewer&&this.viewer.resize()},window.addEventListener(`resize`,this._onWindowResize)}}setDefaultStyle(e){nc.some(t=>t.key===e)&&(this.defaultStyle=e,this.structures.length===0&&(this.currentStyle=e,this._updateStylePickerUI()))}setupEventListeners(){let e=this.element.querySelector(`#btn-toggle-surface`),t=this.element.querySelector(`#btn-reset-view`);this.element.querySelectorAll(`.viewer-style-option`).forEach(e=>{e.addEventListener(`click`,()=>{this.setStyleRepresentation(e.dataset.style),this.element.querySelector(`#viewer-style-picker`).open=!1})}),this.element.querySelectorAll(`.viewer-colorscheme-option`).forEach(e=>{e.addEventListener(`click`,()=>{this.setColorScheme(e.dataset.scheme),this.element.querySelector(`#viewer-colorscheme-picker`).open=!1})}),this.element.querySelectorAll(`.ambient-sample-btn`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.samplePdb;t&&this.onQuickPreviewPdb?this.onQuickPreviewPdb(t):t&&this.loadSingleStructure(t)})}),e.addEventListener(`click`,()=>{this.toggleSurface()}),t.addEventListener(`click`,()=>{this.resetView()}),this.element.querySelectorAll(`.viewer-camera-option`).forEach(e=>{e.addEventListener(`click`,()=>{this.setCameraPreset(e.dataset.cameraPreset);let t=this.element.querySelector(`#viewer-camera-picker`);t&&(t.open=!1)})}),this.element.querySelector(`#btn-toggle-spin`).addEventListener(`click`,()=>{this.toggleSpin()}),this.element.querySelector(`#btn-toggle-morph`).addEventListener(`click`,()=>{this.isMorphing?this.stopMorph():this.structures.length===2&&this.currentRunId&&this.loadMorph(this.structures[0].pdbId,this.structures[1].pdbId)}),this.element.querySelector(`#btn-toggle-fullscreen`).addEventListener(`click`,()=>{document.fullscreenElement?document.exitFullscreen():this.element.requestFullscreen()}),this.element.addEventListener(`fullscreenchange`,()=>{let e=document.fullscreenElement===this.element,t=this.element.querySelector(`#btn-toggle-fullscreen`);t.querySelector(`.material-symbols-outlined`).textContent=e?`fullscreen_exit`:`fullscreen`,t.classList.toggle(`bg-surface-raised`,e),t.classList.toggle(`text-primary`,e),requestAnimationFrame(()=>{this.viewer&&this.viewer.resize()}),setTimeout(()=>{this.viewer&&this.viewer.resize()},150)}),this.element.querySelector(`#btn-toggle-measure`).addEventListener(`click`,()=>{this.toggleMeasureMode()}),this.element.querySelector(`#btn-screenshot`).addEventListener(`click`,()=>{this.downloadScreenshot(1)}),this.element.querySelector(`#btn-download-pdb`).addEventListener(`click`,()=>{this.currentRunId?window.open(A(this.currentRunId),`_blank`):this.structures.length===1&&this.structures[0]?.pdbId&&window.open(en(this.structures[0].pdbId,void 0,!0),`_blank`)}),this.element.querySelector(`#btn-download-zip`).addEventListener(`click`,()=>{this.currentRunId&&window.open(ln(this.currentRunId),`_blank`)}),this._setupStudioControls(),this._wireDropdownDismiss()}_wireDropdownDismiss(){let e=Array.from(this.element.querySelectorAll(`details`));e.forEach(t=>{t.addEventListener(`toggle`,()=>{t.open&&e.forEach(e=>{e!==t&&(e.open=!1)})})}),this._onDocClickClosePickers=t=>{this.element&&e.forEach(e=>{e.open&&!e.contains(t.target)&&(e.open=!1)})},this._onDocKeyClosePickers=t=>{t.key===`Escape`&&this.element&&e.forEach(e=>{e.open=!1})},document.addEventListener(`click`,this._onDocClickClosePickers),document.addEventListener(`keydown`,this._onDocKeyClosePickers)}_syncBottomDrawer(){let e=this.element?.querySelector(`[id="3d-canvas-container"]`),t=this.element?.querySelector(`#hud-story-tour`),n=this.element?.querySelector(`#hud-inspect-card`),r=!!(t&&!t.classList.contains(`hidden`)||n&&!n.classList.contains(`hidden`));e&&e.classList.toggle(`rounded-b-lg`,!r),requestAnimationFrame(()=>{this.viewer&&this.viewer.resize()})}destroy(){this._loadAbortController?.abort(),this._onWindowResize&&window.removeEventListener(`resize`,this._onWindowResize),this._onDocClickClosePickers&&document.removeEventListener(`click`,this._onDocClickClosePickers),this._onDocKeyClosePickers&&document.removeEventListener(`keydown`,this._onDocKeyClosePickers),this._unsubscribeMode?.()}resetView(){this._clearInspectLabel(),this._hideInspectorOverlay(),this.resetCartoonStyles(),this.setCameraPreset(`center`)}_setupStudioControls(){let e=this.element;e.querySelector(`#chk-show-hetatms`)?.addEventListener(`change`,e=>{this.showHetatms=e.target.checked,this.resetCartoonStyles()}),e.querySelector(`#chk-show-waters`)?.addEventListener(`change`,e=>{this.showWaters=e.target.checked,this.resetCartoonStyles()}),e.querySelector(`#chk-fast-backbone`)?.addEventListener(`change`,e=>{this.fastBackboneMode=e.target.checked,this._autoFastBackbone=!1,this.resetCartoonStyles()}),e.querySelector(`#select-surface-type`)?.addEventListener(`change`,e=>{this.surfaceType=e.target.value,this.isSurfaceVisible&&this._rebuildSurface()}),e.querySelector(`#select-surface-color`)?.addEventListener(`change`,e=>{this.surfaceColorMode=e.target.value,this.isSurfaceVisible&&this._rebuildSurface()}),e.querySelector(`#slider-surface-opacity`)?.addEventListener(`input`,t=>{let n=Number.parseInt(t.target.value,10);this.surfaceOpacity=n/100;let r=e.querySelector(`#label-surface-opacity`);r&&(r.textContent=`${n}%`),this.isSurfaceVisible&&this._rebuildSurface()}),e.querySelector(`#slider-slab-clip`)?.addEventListener(`input`,t=>{let n=Number.parseInt(t.target.value,10),r=e.querySelector(`#label-slab-clip`);if(r&&(r.textContent=n===0?`Off`:`${n}%`),this.viewer){if(n===0)this.viewer.setSlab?.(-500,500);else{let e=this._getModelHalfSpan(),t=-e+n/100*e*1.35;this.viewer.setSlab?.(t,Math.max(500,e*4))}this.viewer.render()}}),e.querySelector(`#chk-ortho-camera`)?.addEventListener(`change`,e=>{this.isOrthographic=e.target.checked,this.viewer?.setProjection&&(this.viewer.setProjection(this.isOrthographic?`orthographic`:`perspective`),this.viewer.render())}),e.querySelector(`#chk-pin-measurements`)?.addEventListener(`change`,e=>{this.pinMeasurements=e.target.checked}),e.querySelector(`#btn-zoom-in`)?.addEventListener(`click`,()=>{this.viewer?.zoom&&(this.viewer.zoom(1.25),this.viewer.render())}),e.querySelector(`#btn-zoom-out`)?.addEventListener(`click`,()=>{this.viewer?.zoom&&(this.viewer.zoom(.8),this.viewer.render())}),e.querySelector(`#btn-clear-annotations`)?.addEventListener(`click`,()=>{this._clearMeasurement(),this._clearInspectLabel(),this._hideInspectorOverlay(),this.resetCartoonStyles()}),e.querySelector(`#select-canvas-bg`)?.addEventListener(`change`,e=>{this.canvasBg=e.target.value,this.viewer&&(this.viewer.setBackgroundColor(this.canvasBg),this.viewer.render())}),e.querySelector(`#chk-hide-hud`)?.addEventListener(`change`,t=>{this.hudHidden=t.target.checked,e.querySelectorAll(`.viewer-hud-panel`).forEach(e=>{e.style.visibility=this.hudHidden?`hidden`:`visible`})}),e.querySelector(`#btn-screenshot-hidpi`)?.addEventListener(`click`,()=>{this.downloadScreenshot(2);let t=e.querySelector(`#viewer-studio-picker`);t&&(t.open=!1)})}toggleSurface(e){if(!this.viewer)return;let t=typeof e==`boolean`?e:!this.isSurfaceVisible,n=this.element?.querySelector(`#btn-toggle-surface`);if(!t)this.viewer.removeAllSurfaces(),this.isSurfaceVisible=!1;else{if(this.loadedAtomCount>oc&&this.surfaceType!==`VDW`){this.surfaceType=`VDW`;let e=this.element?.querySelector(`#select-surface-type`);e&&(e.value=`VDW`),W(`Large structure (${this.loadedAtomCount.toLocaleString(`en-US`)} atoms): switched to fast VDW surface to keep 3D smooth.`,`info`)}this._rebuildSurface(),this.isSurfaceVisible=!0}n?.classList.toggle(`bg-surface-raised`,this.isSurfaceVisible),n?.classList.toggle(`text-primary`,this.isSurfaceVisible),n?.setAttribute(`aria-pressed`,String(this.isSurfaceVisible)),this.viewer.render()}_getModelHalfSpan(){let e=(this.viewer?.getModel?.())?.selectedAtoms?.({})||[],t=1/0,n=-1/0,r=1/0,i=-1/0,a=1/0,o=-1/0;for(let s of e)typeof s.x==`number`&&(t=Math.min(t,s.x),n=Math.max(n,s.x),r=Math.min(r,s.y),i=Math.max(i,s.y),a=Math.min(a,s.z),o=Math.max(o,s.z));return Number.isFinite(t)?Math.max(15,Math.hypot(n-t,i-r,o-a)*.55):50}_rebuildSurface(){if(!this.viewer)return;this.viewer.removeAllSurfaces();let e={SAS:$3Dmol?.SurfaceType?.SAS??1,SES:$3Dmol?.SurfaceType?.SES??3,VDW:$3Dmol?.SurfaceType?.VDW??0},t=e[this.surfaceType]??e.SAS,n={opacity:this.surfaceOpacity};this.surfaceColorMode===`hydrophobicity`?n.colorfunc=e=>U(e.resn):this.surfaceColorMode===`charge`?n.colorfunc=e=>H(e.resn):n.colorscheme=`whiteCarbon`,this.viewer.addSurface(t,n),this.viewer.render()}_updateStylePickerUI(){this.element?.querySelectorAll(`.viewer-style-option`).forEach(e=>{let t=e.dataset.style===this.currentStyle;e.classList.toggle(`bg-surface-raised`,t),e.classList.toggle(`text-primary`,t)});let e=this.element?.querySelector(`#viewer-style-label`),t=nc.find(e=>e.key===this.currentStyle);e&&t&&(e.textContent=this.structures.length>0?t.label:`Style`)}_updateColorSchemePopoverUI(){this.element?.querySelectorAll(`.viewer-colorscheme-option`).forEach(e=>{let t=e.dataset.scheme;t===`confidence`&&(e.disabled=!this.hasPlddtStructures()),t===`pae-domains`&&(e.disabled=!this.hasAlphaFoldStructures());let n=t===this.currentColorScheme;e.classList.toggle(`bg-surface-raised`,n),e.classList.toggle(`text-primary`,n)});let e=this.element?.querySelector(`#viewer-color-label`),t=rc.find(e=>e.key===this.currentColorScheme);e&&t&&(e.textContent=this.structures.length>0&&this.currentColorScheme!==`chain`?t.label.split(` `)[0]:`Color`),this._refreshColorLegend()}_refreshColorLegend(){let e=this.element?.querySelector(`#hud-color-legend`);e&&(this.structures.length===0?e.classList.add(`hidden`):(e.classList.remove(`hidden`),os(e,this.currentColorScheme,this.loadedAtomCount,this.loadedResidueCount)))}setStyleRepresentation(e){this.currentStyle=e,this._updateStylePickerUI(),this.resetCartoonStyles()}_effectiveChainFor(e){if(e.sourceChain&&e.sourceChain!==`?`)return e.sourceChain;if(!this.currentRunId&&this.singleModelChains.length>0)return this.singleModelChains[0]}_scoreCacheKey(e){let t=this._effectiveChainFor(e)||`ALL`;return`${e.pdbId}:${t}`}async setColorScheme(e){this.currentColorScheme=e;let t=this._colorSchemeToken=(this._colorSchemeToken||0)+1,n=this.structures.map(e=>e.pdbId).join(`,`);this._updateColorSchemePopoverUI();let r={missense:()=>this.loadMissenseScores(),domain:()=>this.loadDomainColors(),disorder:()=>this.loadDisorderScores(),flexibility:()=>this.loadFlexibilityScores(),"pae-domains":()=>this.loadPaeDomainColors(),"clinical-variants":()=>this.loadClinicalVariantColors()};if(r[e]){await r[e]();let i=this.structures.map(e=>e.pdbId).join(`,`);if(this._colorSchemeToken!==t||this.currentColorScheme!==e||i!==n)return}this.resetCartoonStyles()}async loadMissenseScores(){let e=this.structures.filter(e=>!(this._scoreCacheKey(e)in this.missenseScoresByPdbId));e.length!==0&&await Promise.all(e.map(async e=>{let t=this._scoreCacheKey(e);try{let n=this._effectiveChainFor(e),r=await lr(e.pdbId,n);this.missenseScoresByPdbId[t]=r.tolerance?.per_residue_average||{}}catch(n){console.error(`Failed to load mutation tolerance for ${e.pdbId}:`,n),this.missenseScoresByPdbId[t]={}}}))}async loadDomainColors(){let e=this.structures.filter(e=>!(this._scoreCacheKey(e)in this.domainColorsByPdbId));e.length!==0&&await Promise.all(e.map(async e=>{let t=this._scoreCacheKey(e);try{let n=this._effectiveChainFor(e),r=(await tr(e.pdbId,n)).annotation?.domains||[],i={};r.forEach((e,t)=>{((n?e.highlight_chains?.[n]:null)||Object.values(e.highlight_chains||{})[0]||[]).forEach(e=>{i[e]=ac(t)})}),this.domainColorsByPdbId[t]=i}catch(n){console.error(`Failed to load domain annotation for ${e.pdbId}:`,n),this.domainColorsByPdbId[t]={}}}))}async loadDisorderScores(){let e=this.structures.filter(e=>!(this._scoreCacheKey(e)in this.disorderScoresByPdbId));e.length!==0&&await Promise.all(e.map(async e=>{let t=this._scoreCacheKey(e);try{let n=this._effectiveChainFor(e),r=await ur(e.pdbId,n);this.disorderScoresByPdbId[t]=r.disorder?.per_residue_score||{}}catch(n){console.error(`Failed to load disorder prediction for ${e.pdbId}:`,n),this.disorderScoresByPdbId[t]={}}}))}_disorderColorPartFor(e){let t=this.disorderScoresByPdbId[this._scoreCacheKey(e)];return!t||Object.keys(t).length===0?{color:e.color}:{colorfunc:e=>{let n=t[e.resi];return n===void 0?`#4B5563`:this._missenseColorForScore(n)}}}async loadFlexibilityScores(){let e=e=>`${e.pdbId}:${this.currentRunId||`single`}`,t=this.structures.filter(t=>!(e(t)in this.flexibilityScoresByPdbId));t.length!==0&&await Promise.all(t.map(async t=>{let n=e(t);try{let{residue_numbers:e,flexibility:r}=(await dr(t.pdbId,this.currentRunId)).flexibility||{},i={};(e||[]).forEach((e,t)=>{i[e]=r[t]}),this.flexibilityScoresByPdbId[n]=i}catch(e){console.error(`Failed to load flexibility prediction for ${t.pdbId}:`,e),this.flexibilityScoresByPdbId[n]={},W(`Could not compute GNM flexibility for ${t.pdbId}.`,`info`)}}))}_flexibilityColorPartFor(e){let t=this.flexibilityScoresByPdbId[`${e.pdbId}:${this.currentRunId||`single`}`];return!t||Object.keys(t).length===0?{color:e.color}:{colorfunc:e=>{let n=t[e.resi];return n===void 0?`#4B5563`:this._missenseColorForScore(n)}}}_domainColorPartFor(e){let t=this.domainColorsByPdbId[this._scoreCacheKey(e)];return!t||Object.keys(t).length===0?{color:e.color}:{colorfunc:e=>t[e.resi]??`#4B5563`}}async loadPaeDomainColors(){let e=this.structures.filter(e=>(e.pdbId||``).toUpperCase().startsWith(`AF-`)&&!(e.pdbId in this.paeDomainColorsByPdbId));e.length!==0&&await Promise.all(e.map(async e=>{try{let t=await ii(e.pdbId),n={};(t.domains||[]).forEach((e,t)=>{e.forEach(e=>{n[e]=ac(t)})}),this.paeDomainColorsByPdbId[e.pdbId]=n}catch(t){console.error(`Failed to load PAE domain split for ${e.pdbId}:`,t),this.paeDomainColorsByPdbId[e.pdbId]={}}}))}_paeDomainsColorPartFor(e){let t=this.paeDomainColorsByPdbId[e.pdbId];return!t||Object.keys(t).length===0?{color:e.color}:{colorfunc:e=>t[e.resi]??`#4B5563`}}async loadClinicalVariantColors(){let e=this.structures.filter(e=>!(this._scoreCacheKey(e)in this.clinicalVariantTiersByPdbId));e.length!==0&&await Promise.all(e.map(async e=>{let t=this._scoreCacheKey(e);try{let n=this._effectiveChainFor(e),r=await ir(e.pdbId,n);this.clinicalVariantTiersByPdbId[t]=r.variants?.per_residue||{}}catch(n){console.error(`Failed to load clinical variants for ${e.pdbId}:`,n),this.clinicalVariantTiersByPdbId[t]={}}}))}_clinicalVariantsColorPartFor(e){let t=this.clinicalVariantTiersByPdbId[this._scoreCacheKey(e)];if(!t||Object.keys(t).length===0)return{color:e.color};let n={pathogenic:`#EF4444`,vus:`#F59E0B`,benign:`#10B981`,unclassified:`#60A5FA`};return{colorfunc:e=>{let r=t[e.resi];return r?n[r.tier]||`#60A5FA`:`#4B5563`}}}toggleSpin(){if(!this.viewer)return;this.isSpinning=!this.isSpinning,this.viewer.spin(this.isSpinning?`y`:!1);let e=this.element.querySelector(`#btn-toggle-spin`);e.classList.toggle(`bg-surface-raised`,this.isSpinning),e.classList.toggle(`text-primary`,this.isSpinning),e.setAttribute(`aria-pressed`,String(this.isSpinning))}_updateMorphButtonUI(){let e=this.element?.querySelector(`#btn-toggle-morph`);e&&(e.disabled=!(this.structures.length===2&&this.currentRunId),e.classList.toggle(`bg-surface-raised`,this.isMorphing),e.classList.toggle(`text-primary`,this.isMorphing),e.setAttribute(`aria-pressed`,String(this.isMorphing)))}_updateDownloadButtonsUI(){let e=this.element?.querySelector(`#btn-download-pdb`),t=this.element?.querySelector(`#btn-download-zip`),n=!!this.currentRunId,r=!(n||this.structures.length!==1||!this.structures[0]?.pdbId);e&&(e.disabled=!(n||r)),t&&(t.disabled=!n)}async loadMorph(e,t,n=20){if(this.viewer&&this.currentRunId)try{let r=await fetch(dt(this.currentRunId,e,t,n));if(!r.ok)throw Error(`Failed to fetch morph frames: ${r.statusText}`);let i=await r.text();this.viewer.clear(),this.viewer.addModelsAsFrames(i,`pdb`),this.viewer.setStyle({},{sphere:{scale:.4,colorscheme:`whiteCarbon`}}),this.viewer.zoomTo(),this.viewer.animate({loop:`forward`,interval:80,reps:0}),this.isMorphing=!0,this._updateMorphButtonUI()}catch(e){console.error(`Error loading morph animation:`,e),W(`Could not load morph animation: ${e.message}`,`error`)}}stopMorph(){this.viewer&&(this.viewer.stopAnimate(),this.isMorphing=!1,this._updateMorphButtonUI(),this._reloadSuperpositionView())}async _reloadSuperpositionView(){if(this.viewer&&this.currentRunId)try{let e=await fetch(A(this.currentRunId));if(!e.ok)return;let t=await e.text();this.viewer.clear(),this.viewer.addModel(t,`pdb`),this._applyAllLoadedStyles(),this._wireClickHandler(),this.viewer.zoomTo(),this.viewer.render()}catch(e){console.error(`Error restoring superposition view after morph:`,e)}}setCameraPreset(e){if(this.viewer){switch(this._initialCameraView&&typeof this.viewer.setView==`function`&&this.viewer.setView(this._initialCameraView),e){case`front`:this.viewer.zoomTo();break;case`back`:this.viewer.zoomTo(),this.viewer.rotate(180,`y`);break;case`top`:this.viewer.zoomTo(),this.viewer.rotate(90,`x`);break;case`bottom`:this.viewer.zoomTo(),this.viewer.rotate(-90,`x`);break;case`side`:this.viewer.zoomTo(),this.viewer.rotate(90,`y`);break;default:this.viewer.zoomTo()}this.viewer.render()}}downloadScreenshot(e=1){if(!this.viewer)return;let t=this.element?.querySelector(`#viewer-canvas-3dmol`),n=null,r=null;e>1&&t&&t.clientWidth>0&&t.clientHeight>0&&(n=t.style.width,r=t.style.height,t.style.width=`${t.clientWidth*e}px`,t.style.height=`${t.clientHeight*e}px`,this.viewer.resize?.()),this.viewer.render();let i=this.viewer.pngURI();e>1&&t&&n!==null&&(t.style.width=n,t.style.height=r,this.viewer.resize?.(),this.viewer.render());let a=(this.structures.length>0?this.structures.map(e=>e.pdbId).join(`_`):`structure`).replace(/[^A-Za-z0-9_.-]/g,`_`),o=e>1?`_${e}x`:``,s=document.createElement(`a`);s.href=i,s.download=`structscope_${a}${o}.png`,document.body.appendChild(s),s.click(),s.remove();let c=this.element?.querySelector(`#btn-screenshot`);if(c){let e=c.innerHTML;c.innerHTML=`<span class="material-symbols-outlined text-[16px] text-success">check</span><span class="font-label-sm text-[11px] text-success">Saved</span>`,setTimeout(()=>{c&&(c.innerHTML=e)},1500)}}_buildStructures(e,t){return e.map((e,n)=>({pdbId:e,mustangChain:String.fromCodePoint(65+n),sourceChain:t?.[e]||`?`,color:G(n)}))}_sizeParamsFor(e){switch(e){case`stick`:return{radius:.25};case`sphere`:return{scale:.3};case`line`:return{linewidth:2};case`cross`:return{linewidth:2,radius:.45};default:return{}}}_computeRange(e){let t=1/0,n=-1/0;for(let r of e)typeof r!=`number`||Number.isNaN(r)||(r<t&&(t=r),r>n&&(n=r));return{min:t,max:n}}_plddtColorPartFor(e){if(!this._isPlddtStructure(e.pdbId))return{color:e.color};let t=this.viewer?.getModel();if(!t)return{color:e.color};let n=t.selectedAtoms(this._selectorFor(e)).map(e=>e.b).filter(e=>typeof e==`number`);if(n.length===0)return{color:e.color};let{min:r,max:i}=this._computeRange(n),a=i<=1.01?1:100,o=Math.min(r,0);return{colorscheme:{prop:`b`,gradient:`roygb`,min:o,max:Math.max(o+.01,a)}}}_bfactorColorPartFor(e){let t=this.viewer?.getModel();if(!t)return{colorscheme:{prop:`b`,gradient:`rwb`,min:10,max:60}};let n=t.selectedAtoms(this._selectorFor(e)).map(e=>e.b).filter(e=>typeof e==`number`);if(n.length===0)return{color:e.color};let{min:r,max:i}=this._computeRange(n);return{colorscheme:{prop:`b`,gradient:`rwb`,min:r,max:Math.max(r+1,i)}}}_missenseColorForScore(e){let t=Math.max(0,Math.min(1,e)),n={r:34,g:197,b:94},r={r:178,g:58,b:58},i=(e,n)=>Math.round(e+(n-e)*t);return`#${[i(n.r,r.r),i(n.g,r.g),i(n.b,r.b)].map(e=>e.toString(16).padStart(2,`0`)).join(``)}`}_missenseColorPartFor(e){let t=this.missenseScoresByPdbId[this._scoreCacheKey(e)];return!t||Object.keys(t).length===0?{color:e.color}:{colorfunc:e=>{let n=t[e.resi];return n===void 0?`#4B5563`:this._missenseColorForScore(n)}}}_colorPartFor(e){switch(this.currentColorScheme){case`secondary`:return{colorscheme:`ssPyMOL`};case`spectrum`:return{colorscheme:`spectrum`};case`element`:return{colorscheme:`Jmol`};case`hydrophobicity`:return{colorfunc:e=>U(e.resn)};case`charge`:return{colorfunc:e=>H(e.resn)};case`bfactor`:return this._bfactorColorPartFor(e);case`confidence`:return this._plddtColorPartFor(e);case`missense`:return this._missenseColorPartFor(e);case`domain`:return this._domainColorPartFor(e);case`disorder`:return this._disorderColorPartFor(e);case`flexibility`:return this._flexibilityColorPartFor(e);case`pae-domains`:return this._paeDomainsColorPartFor(e);case`clinical-variants`:return this._clinicalVariantsColorPartFor(e);default:return{color:e.color}}}_dimColor(e,t){let n=(this.canvasBg||`#050608`).replace(`#`,``),r=Number.parseInt(n,16),i=Number.isNaN(r)?{r:5,g:6,b:8}:{r:r>>16&255,g:r>>8&255,b:r&255},a=Number.parseInt(e.replace(`#`,``),16),o=a>>16&255,s=a>>8&255,c=a&255,l=(e,n)=>Math.round(e+(n-e)*t);return`#${[l(o,i.r),l(s,i.g),l(c,i.b)].map(e=>e.toString(16).padStart(2,`0`)).join(``)}`}_styleFor(e,{opacity:t=.85}={}){if(this.fastBackboneMode)return{cartoon:{...this._colorPartFor(e),opacity:t,style:`trace`,thickness:.3}};let n=this.currentStyle,r=this._colorPartFor(e);return(n===`line`||n===`cross`)&&t<.85&&r.color&&(r={color:this._dimColor(r.color,1-t/.85)}),n===`ballstick`?{stick:{...r,opacity:t,radius:.16},sphere:{...r,opacity:t,scale:.26}}:{[n]:{...r,opacity:t,...this._sizeParamsFor(n)}}}_setLoadingOverlay(e,t=`Loading 3D coordinates…`){let n=this.element?.querySelector(`#viewer-loading-overlay`),r=this.element?.querySelector(`#viewer-loading-text`);r&&(r.textContent=t),n&&(n.classList.toggle(`hidden`,!e),n.classList.toggle(`flex`,e))}_showErrorBanner(e,t){let n=this.element?.querySelector(`#viewer-error-banner`),r=this.element?.querySelector(`#viewer-error-text`),i=this.element?.querySelector(`#viewer-retry-btn`);if(n&&(r&&(r.textContent=e),n.classList.remove(`hidden`),n.classList.add(`flex`),i)){let e=i.cloneNode(!0);i.replaceWith(e),e.addEventListener(`click`,()=>{this._hideErrorBanner(),t&&t()})}}_hideErrorBanner(){let e=this.element?.querySelector(`#viewer-error-banner`);e&&(e.classList.add(`hidden`),e.classList.remove(`flex`))}_inspectLoadedModelMetrics(){this.loadedAtomCount=0,this.loadedResidueCount=0,this.singleModelChains=[];let e=this.viewer?.getModel?.();if(!e||typeof e.selectedAtoms!=`function`)return;let t=e.selectedAtoms({})||[];this.loadedAtomCount=t.length;let n=new Set,r=new Set;if(t.forEach(e=>{e.chain&&r.add(e.chain),e.hetflag||n.add(`${e.chain||``}:${e.resi}`)}),this.loadedResidueCount=n.size,this.singleModelChains=[...r],this.loadedAtomCount>sc&&!this.fastBackboneMode){this.fastBackboneMode=!0,this._autoFastBackbone=!0;let e=this.element?.querySelector(`#chk-fast-backbone`);e&&(e.checked=!0),W(`Mega-structure loaded (${this.loadedAtomCount.toLocaleString(`en-US`)} atoms). Enabled Fast Backbone Trace for smooth 3D rotation.`,`info`)}else if(this.loadedAtomCount<=sc&&this._autoFastBackbone){this.fastBackboneMode=!1,this._autoFastBackbone=!1;let e=this.element?.querySelector(`#chk-fast-backbone`);e&&(e.checked=!1)}}_applyAllLoadedStyles({opacity:e=.85}={}){if(!this.viewer)return;let t=!this.currentRunId&&this.structures.length===1&&this.structures[0]?.mustangChain===null;if(t){let n=this.structures[0];this.viewer.setStyle({},this._styleFor(n,{opacity:e})),this.singleModelChains.length>1&&this.currentColorScheme===`chain`?this.singleModelChains.forEach((t,r)=>{if(this.hiddenKeys.has(`chain:${t}`))this.viewer.setStyle({chain:t},{});else{let i={...n,color:G(r)};this.viewer.setStyle({chain:t},this._styleFor(i,{opacity:e}))}}):this.singleModelChains.length>=1&&this.singleModelChains.forEach(e=>{this.hiddenKeys.has(`chain:${e}`)&&this.viewer.setStyle({chain:e},{})}),this._overlayHetatmsAndFallback(),this._overlayClinicalVariantSpheres(t)}else this.structures.forEach(t=>{let n=`struct:${t.pdbId}:${t.mustangChain}`;this.hiddenKeys.has(n)?this.viewer.setStyle(this._selectorFor(t),{}):this.viewer.setStyle(this._selectorFor(t),this._styleFor(t,{opacity:e}))}),this._overlayHetatmsAndFallback(),this._overlayClinicalVariantSpheres(!1)}_overlayClinicalVariantSpheres(e){this.currentColorScheme===`clinical-variants`&&this.viewer?.addStyle&&this.structures.forEach(t=>{let n=this.clinicalVariantTiersByPdbId[this._scoreCacheKey(t)]||{},r=Object.entries(n).filter(([,e])=>e?.tier===`pathogenic`).map(([e])=>Number.parseInt(e,10)).filter(Number.isFinite);if(r.length===0)return;let i=e?this._effectiveChainFor(t):t.mustangChain,a=i?{chain:i,resi:r,atom:`CA`}:{resi:r,atom:`CA`};this.viewer.addStyle(a,{sphere:{color:`#EF4444`,scale:.55,opacity:.92}})})}_overlayHetatmsAndFallback(){if(!this.viewer||typeof this.viewer.addStyle!=`function`)return;let e=this.viewer.getModel?.();if(!e||typeof e.selectedAtoms!=`function`||!(e.selectedAtoms({})||[]).some(e=>e.atom||e.elem||typeof e.x==`number`))return;let t=(e.selectedAtoms({atom:[`CA`,`P`,`C4'`]})||[]).length>0;this.currentStyle===`cartoon`&&!t&&this.viewer.addStyle({},{stick:{radius:.22,colorscheme:`Jmol`}}),(e.selectedAtoms({hetflag:!0,not:{resn:`HOH`}})||[]).length>0&&(this.showHetatms||!t?(this.viewer.addStyle({hetflag:!0,not:{resn:`HOH`}},{stick:{radius:.24,colorscheme:`Jmol`}}),this.viewer.addStyle({hetflag:!0,bonds:0,not:{resn:`HOH`}},{sphere:{scale:.35,colorscheme:`Jmol`}})):this.viewer.setStyle({hetflag:!0,not:{resn:`HOH`}},{})),(e.selectedAtoms({resn:`HOH`})||[]).length>0&&(this.showWaters?this.viewer.addStyle({resn:`HOH`},{sphere:{scale:.22,color:`#38BDF8`,opacity:.65}}):this.viewer.setStyle({resn:`HOH`},{}))}_renderEmptyHUD(){let e=this.element.querySelector(`#hud-structure-legend`),t=this.element.querySelector(`#hud-rmsd-container`),n=this.element.querySelector(`#viewer-title-heading`);n&&(n.textContent=`3D Molecular Viewer`),this._updateMorphButtonUI(),this._updateDownloadButtonsUI(),this._refreshColorLegend(),e&&(e.classList.add(`hidden`),e.innerHTML=`<span class="font-label-sm text-label-sm text-muted font-mono">No structures loaded</span>`),t&&(t.classList.add(`hidden`),t.innerHTML=`
                <span class="font-label-sm text-label-sm text-secondary uppercase">Global RMSD</span>
                <span class="font-headline-md text-headline-md text-success font-semibold">-- Å</span>
            `)}_renderHUD(){let e=this.element.querySelector(`#hud-structure-legend`),t=this.element.querySelector(`#hud-rmsd-container`),n=this.element.querySelector(`#viewer-title-heading`);n&&(n.textContent=`Superposition Viewer`),this._updateMorphButtonUI(),this._updateDownloadButtonsUI(),this._refreshColorLegend(),e?.classList.remove(`hidden`),t?.classList.remove(`hidden`),e.innerHTML=this.structures.map(e=>{let t=`struct:${e.pdbId}:${e.mustangChain}`,n=this.hiddenKeys.has(t);return`
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0 ${n?`opacity-40`:``}">
                    <div class="w-2 h-2 rounded-full shrink-0" style="background-color: ${e.color};"></div>
                    <span class="font-label-sm text-label-sm text-primary font-mono truncate">${j(e.pdbId)} (Chain ${j(e.sourceChain)})</span>
                </div>
                <button type="button" data-toggle-vis="${j(t)}" class="hud-vis-toggle text-secondary hover:text-primary shrink-0" title="${n?`Show structure`:`Hide structure`}" aria-label="Toggle visibility for ${j(e.pdbId)}">
                    <span class="material-symbols-outlined text-[14px]">${n?`visibility_off`:`visibility`}</span>
                </button>
            </div>
        `}).join(``),this._wireHudVisibilityButtons(e),t.innerHTML=this.structures.length<=2||!this.rmsdDf?`
                <span class="font-label-sm text-label-sm text-secondary uppercase">Global RMSD</span>
                <span class="font-headline-md text-headline-md text-success font-semibold">${this._meanRmsd()}</span>
            `:`
            <span class="font-label-sm text-label-sm text-secondary uppercase mb-1">Pairwise RMSD</span>
            <div class="flex flex-col gap-1 items-end">
                ${this._pairwiseRmsdRows().map(e=>`
                    <div class="flex items-center gap-2 text-body-sm">
                        <span class="text-secondary">${j(e.a)} &harr; ${j(e.b)}</span>
                        <span class="text-success font-semibold">${e.value.toFixed(2)} Å</span>
                    </div>
                `).join(``)}
            </div>
        `}_wireHudVisibilityButtons(e){e?.querySelectorAll(`.hud-vis-toggle`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.toggleVis;t&&(this.hiddenKeys.has(t)?this.hiddenKeys.delete(t):this.hiddenKeys.add(t),this._applyAllLoadedStyles(),this.viewer?.render(),this.currentRunId?this._renderHUD():this.structures[0]&&this._renderSingleStructureHUD(this.structures[0].pdbId))})})}_pairwiseRmsdRows(){if(!this.rmsdDf?.index||!this.rmsdDf?.data)return[];let{index:e,data:t}=this.rmsdDf,n=[];for(let r=0;r<e.length;r++)for(let i=r+1;i<e.length;i++)n.push({a:e[r],b:e[i],value:t[r][i]});return n}_meanRmsd(){let e=this._pairwiseRmsdRows();return e.length===0?`-- Å`:`${(e.reduce((e,t)=>e+t.value,0)/e.length).toFixed(2)} Å`}_detectStructureFormat(e){let t=(e||``).trimStart();return t.startsWith(`data_`)||(t.split(`
`).find(e=>e.trim()&&!e.trim().startsWith(`#`))||``).startsWith(`data_`)||t.includes(`_atom_site.`)?`cif`:`pdb`}_resetTransientViewerState(){this._clearMeasurement(),this._clearInspectLabel(),this.isSurfaceVisible=!1;let e=this.element?.querySelector(`#btn-toggle-surface`);e?.classList.remove(`bg-surface-raised`,`text-primary`),e?.setAttribute(`aria-pressed`,`false`),this.isMorphing&&this.viewer&&this.viewer.stopAnimate(),this.isMorphing=!1,this.isSpinning&&this.viewer&&this.viewer.spin(!1),this.isSpinning=!1;let t=this.element?.querySelector(`#btn-toggle-spin`);t?.classList.remove(`bg-surface-raised`,`text-primary`),t?.setAttribute(`aria-pressed`,`false`)}async _syncSchemeAfterLoad(){this.currentColorScheme===`confidence`&&!this.hasPlddtStructures()&&(this.currentColorScheme=`chain`),this.currentColorScheme===`pae-domains`&&!this.hasAlphaFoldStructures()&&(this.currentColorScheme=`chain`),new Set([`missense`,`domain`,`disorder`,`flexibility`,`pae-domains`,`clinical-variants`]).has(this.currentColorScheme)&&await this.setColorScheme(this.currentColorScheme)}async loadSuperposition(e,t,n,r){this.viewer||this.init3Dmol();let i=++this._loadToken;this._loadAbortController?.abort();let a=typeof AbortController<`u`?new AbortController:null;this._loadAbortController=a,this._hideErrorBanner(),this.exitStoryTour(!1),this._hideInspectorOverlay(),this.element.querySelector(`#ambient-placeholder`).style.display=`none`,this._setLoadingOverlay(!0,`Loading superimposed 3D alignment…`);try{let o=await fetch(A(e),a?{signal:a.signal}:void 0);if(!o.ok)throw Error(`Failed to fetch alignment PDB (${o.status})`);let s=await o.text();return i!==this._loadToken||!this.viewer?!1:(this._resetTransientViewerState(),this.hiddenKeys.clear(),this.currentRunId=e,this.structures=this._buildStructures(t,n),this.rmsdDf=r||null,this.viewer.clear(),this.viewer.addModel(s,`pdb`),this._inspectLoadedModelMetrics(),this._applyAllLoadedStyles(),this._wireClickHandler(),this.viewer.zoomTo(),this._initialCameraView=this.viewer.getView?.()||null,this.viewer.render(),this._renderHUD(),this._updateColorSchemePopoverUI(),this._updateStylePickerUI(),await this._syncSchemeAfterLoad(),!0)}catch(a){return a?.name===`AbortError`||i!==this._loadToken||(console.error(`Error loading superposition coordinate data:`,a),this._showErrorBanner(`Could not load superimposed 3D coordinates (${a.message}).`,()=>{this.loadSuperposition(e,t,n,r)})),!1}finally{i===this._loadToken&&this._setLoadingOverlay(!1)}}async loadSingleStructure(e,t=null,{preserveTour:n=!1}={}){this.viewer||this.init3Dmol();let r=++this._loadToken;this._loadAbortController?.abort();let i=typeof AbortController<`u`?new AbortController:null;this._loadAbortController=i,this._hideErrorBanner(),n||this.exitStoryTour(!1),this._hideInspectorOverlay(),this.element.querySelector(`#ambient-placeholder`).style.display=`none`,this._setLoadingOverlay(!0,`Loading ${e} in 3D…`);try{let n=await fetch(en(e,void 0,!0),i?{signal:i.signal}:void 0);if(!n.ok)throw Error(`Structure ${e} unavailable (${n.status})`);let a=await n.text();if(!a?.trim())throw Error(`Empty structure coordinate file returned for ${e}`);if(r!==this._loadToken||!this.viewer)return!1;this._resetTransientViewerState(),this.hiddenKeys.clear(),this.currentRunId=null,this.structures=[{pdbId:e,mustangChain:null,sourceChain:t,color:G(0)}],this.rmsdDf=null,this.viewer.clear();let o=this._detectStructureFormat(a);return this.viewer.addModel(a,o),this._inspectLoadedModelMetrics(),this._applyAllLoadedStyles(),this._wireClickHandler(),t&&this.singleModelChains.includes(t)?this.viewer.zoomTo({chain:t}):this.viewer.zoomTo(),this._initialCameraView=this.viewer.getView?.()||null,this.viewer.render(),this._renderSingleStructureHUD(e),this._updateColorSchemePopoverUI(),this._updateStylePickerUI(),await this._syncSchemeAfterLoad(),!0}catch(i){return i?.name===`AbortError`||r!==this._loadToken||(console.error(`Error loading single structure:`,i),this._showErrorBanner(`Could not render ${e} in 3D (${i.message}).`,()=>{this.loadSingleStructure(e,t,{preserveTour:n})})),!1}finally{r===this._loadToken&&this._setLoadingOverlay(!1)}}focusSingleChain(e){this.viewer&&!this.currentRunId&&this.structures.length===1&&(this.structures[0].sourceChain=e,e&&this.singleModelChains.includes(e)?this.viewer.zoomTo({chain:e}):this.viewer.zoomTo(),this.viewer.render(),this._renderSingleStructureHUD(this.structures[0].pdbId),this._syncSchemeAfterLoad())}async playStoryTour(e){e?.pdbId&&await this.loadSingleStructure(e.pdbId,null,{preserveTour:!0})&&(this.activeTour=e,this.activeTourStep=0,this._applyTourStep(0))}_resolveTourTargetSelection(e){if(e.focusHetatm){let t=this.viewer.getModel?.(),n=e.chain?{resn:e.focusHetatm,chain:e.chain}:{resn:e.focusHetatm};return(t?.selectedAtoms?.(n)||[]).length>0?n:(t?.selectedAtoms?.({resn:e.focusHetatm})||[]).length>0?{resn:e.focusHetatm}:e.fallbackResi?{chain:e.chain,resi:e.fallbackResi}:{}}return e.focusResi?e.chain?{chain:e.chain,resi:e.focusResi}:{resi:e.focusResi}:null}_applyTourStep(e){if(!this.activeTour)return;this.activeTourStep=e,this._renderTourOverlay();let t=this.activeTour.chapters[e]?.cameraAction;if(!t||!this.viewer)return;t.style&&(this.currentStyle=t.style,this._updateStylePickerUI()),t.colorScheme&&(this.currentColorScheme=t.colorScheme,this._updateColorSchemePopoverUI()),typeof t.showHetatms==`boolean`&&(this.showHetatms=t.showHetatms);let n=typeof t.ghostOpacity==`number`?t.ghostOpacity:.85;this._applyAllLoadedStyles({opacity:n}),t.surface?this.toggleSurface(!0):this.isSurfaceVisible&&this.toggleSurface(!1);let r=this._resolveTourTargetSelection(t);if(r){let e=t.focusHetatm?{stick:{color:K,radius:.38},sphere:{color:K,scale:.45}}:{stick:{color:K,radius:.42},sphere:{color:K,scale:.55},cartoon:{color:K,opacity:1}};this.viewer.addStyle?.(r,e),this.viewer.zoomTo(r)}else t.zoomAll&&this.viewer.zoomTo();this.viewer.render()}_renderTourOverlay(){let e=this.element?.querySelector(`#hud-story-tour`);e&&this.activeTour&&(this._hideInspectorOverlay(),ls(e,{tour:this.activeTour,chapterIndex:this.activeTourStep,onStepChange:e=>this._applyTourStep(e),onExit:()=>this.exitStoryTour(!0)}),this._syncBottomDrawer())}exitStoryTour(e=!0){this.activeTour=null,this.activeTourStep=0;let t=this.element?.querySelector(`#hud-story-tour`);t&&(t.classList.add(`hidden`),t.innerHTML=``),this._syncBottomDrawer(),e&&this.viewer&&this.structures.length>0&&(this.isSurfaceVisible&&this.toggleSurface(!1),this.resetCartoonStyles())}_wireClickHandler(){this.viewer&&this.viewer.setClickable({},!0,e=>{this.interactionMode===`measure`?this._handleMeasureClick(e):this._handleInspectClick(e)})}_renderSingleStructureHUD(e){let t=this.element.querySelector(`#hud-structure-legend`),n=this.element.querySelector(`#hud-rmsd-container`),r=this.element.querySelector(`#viewer-title-heading`);if(r&&(r.textContent=`3D Structure Inspector`),t){t.classList.remove(`hidden`);let n=this.loadedResidueCount>0?`<span class="font-mono text-[10px] text-muted">${this.loadedResidueCount.toLocaleString(`en-US`)} res</span>`:``;if(this.singleModelChains.length>1)t.innerHTML=`
                    <div class="flex items-center justify-between gap-2">
                        <span class="font-mono text-[10px] text-secondary uppercase tracking-wider">${j(e)} · ${this.singleModelChains.length} Chains</span>
                        ${n}
                    </div>
                    ${this.singleModelChains.map((e,t)=>{let n=`chain:${e}`,r=this.hiddenKeys.has(n);return`
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 ${r?`opacity-40`:``}">
                                <div class="w-2 h-2 rounded-full shrink-0" style="background-color: ${G(t)};"></div>
                                <span class="font-label-sm text-label-sm text-primary font-mono">Chain ${j(e)}</span>
                            </div>
                            <button type="button" data-toggle-vis="${j(n)}" class="hud-vis-toggle text-secondary hover:text-primary shrink-0" title="${r?`Show chain`:`Hide chain`}" aria-label="Toggle Chain ${j(e)}">
                                <span class="material-symbols-outlined text-[14px]">${r?`visibility_off`:`visibility`}</span>
                            </button>
                        </div>
                        `}).join(``)}
                `,this._wireHudVisibilityButtons(t);else{let r=this.structures[0]?.sourceChain?` (Chain ${j(this.structures[0].sourceChain)})`:``;t.innerHTML=`
                    <div class="flex items-center gap-2">
                        <div class="w-2 h-2 rounded-full shrink-0" style="background-color: ${G(0)};"></div>
                        <span class="font-label-sm text-label-sm text-primary font-mono truncate">${j(e)}${r}</span>
                        ${n}
                    </div>
                `}}n&&(n.classList.add(`hidden`),n.innerHTML=``),this._updateMorphButtonUI(),this._updateDownloadButtonsUI(),this._refreshColorLegend()}_isPlddtStructure(e){let t=(e||``).toUpperCase();return t.startsWith(`AF-`)||t.startsWith(`ESM-`)||t.startsWith(`PRED-`)}hasPlddtStructures(){return this.structures.some(e=>this._isPlddtStructure(e.pdbId))}hasAlphaFoldStructures(){return this.structures.some(e=>(e.pdbId||``).toUpperCase().startsWith(`AF-`))}_selectorFor(e){return e.mustangChain?{chain:e.mustangChain}:{}}_highlightSingleLigand(e){let[t,n,r]=String(e).split(`_`),i=Number.parseInt(r,10),a=!Number.isNaN(i)&&n?{resn:t,chain:n,resi:i}:{resn:t,hetflag:!0};return this.viewer.addStyle?.(a,{stick:{color:K,radius:.36},sphere:{color:K,scale:.42}}),a}_resolveContactHighlightColors(e,t,n){if(n===`hydrophobicity`){let t=U(e.resn||e.residue);return[t,t]}if(n===`charge`){let t=H(e.resn||e.residue);return[t,t]}let r=t?t.color:`#8B5CF6`;return[r,r]}showLigandBindingSite(e,t,n,r=`default`){if(!this.viewer)return;this._applyAllLoadedStyles({opacity:.3});let i=this.structures[e],a=!this.currentRunId&&this.structures.length===1&&this.structures[0]?.mustangChain===null,o=i?i.mustangChain:`A`,s=[],c=[];a&&t&&c.push(this._highlightSingleLigand(t)),(n||[]).forEach(e=>{let t=a?e.aligned_resi??e.resi:e.aligned_resi;if(t==null)return;let n=a?e.chain||i?.sourceChain||void 0:o,[l,u]=this._resolveContactHighlightColors(e,i,r),d=n?{chain:n,resi:t}:{resi:t};this.viewer.addStyle(d,{stick:{color:l,radius:.3},cartoon:{color:u,opacity:1}}),s.push(t),c.push(d)}),a?c.length>0?this.viewer.zoomTo({or:c}):this.viewer.zoomTo():s.length>0?this.viewer.zoomTo({chain:o,resi:s}):this.viewer.zoomTo(),this.viewer.render()}highlightResidue(e,t,n,r){if(!this.viewer)return;this._applyAllLoadedStyles({opacity:.35});let i=this.structures[e],a=!this.currentRunId&&this.structures.length===1&&this.structures[0]?.mustangChain===null,o=a?r??n:r;if(o==null){this.viewer.zoomTo(),this.viewer.render();return}let s=i?i.mustangChain:t,c=a?t:s,l=c?{chain:c,resi:o}:{resi:o};this.viewer.addStyle(l,{stick:{color:K,radius:.45},sphere:{color:K,scale:1.3},cartoon:{color:K,opacity:1}}),this.viewer.zoomTo(l),this.viewer.render()}highlightResidues(e){if(!this.viewer)return;this._applyAllLoadedStyles({opacity:.35});let t=[];Object.entries(e||{}).forEach(([e,n])=>{if(!n||n.length===0)return;let r={chain:e,resi:n};this.viewer.addStyle(r,{stick:{color:K,radius:.35},cartoon:{color:K,opacity:1}}),t.push(r)}),t.length===0?this.viewer.zoomTo():this.viewer.zoomTo({or:t}),this.viewer.render()}resetCartoonStyles(){this.viewer&&(this._applyAllLoadedStyles(),this.viewer.zoomTo(),this.viewer.render())}_handleInspectClick(e){if(!this.viewer||(this.inspectLabelHandle&&=(this.viewer.removeLabel(this.inspectLabelHandle),null),!e))return;this.lastInspectedAtom=e,typeof this.onAtomSelect==`function`&&this.onAtomSelect(e);let t=e.chain?` · Chain ${e.chain}`:``,n=`${e.resn} ${e.resi}${t}`;this.inspectLabelHandle=this.viewer.addLabel(n,{position:{x:e.x,y:e.y,z:e.z},backgroundColor:`#111318`,backgroundOpacity:.85,fontColor:`#F5F5F5`,fontSize:12,borderThickness:0}),this.viewer.render(),this.activeTour||this._renderInspectorOverlay(e)}_renderInspectorOverlay(e){let t=this.element?.querySelector(`#hud-inspect-card`);if(!t)return;let n=this.structures[0]||null;this.currentRunId&&e.chain&&(n=this.structures.find(t=>t.mustangChain===e.chain)||n);let r=n?.pdbId||null;cs(t,{atom:this.currentRunId&&n?.sourceChain&&n.sourceChain!==`?`?{...e,chain:n.sourceChain}:e,pdbId:r,isPlddt:this._isPlddtStructure(r),onClose:()=>{this.lastInspectedAtom=null,this._clearInspectLabel(),this._syncBottomDrawer(),this.viewer?.render()},onFetchClinvar:this.onFetchClinvar}),this._syncBottomDrawer()}_hideInspectorOverlay(){this.lastInspectedAtom=null;let e=this.element?.querySelector(`#hud-inspect-card`);e&&(e.classList.add(`hidden`),e.innerHTML=``),this._syncBottomDrawer()}_clearInspectLabel(){this.viewer&&this.inspectLabelHandle&&(this.viewer.removeLabel(this.inspectLabelHandle),this.inspectLabelHandle=null)}_handleMeasureClick(e){if(!this.viewer||!e)return;if(this.measurePoints.length>=2&&(this.pinMeasurements?this.measurePoints=[]:this._clearMeasurement()),this.measurePoints.length===0){this.measurePoints.push(e);let t=this.viewer.addLabel(`A`,{position:{x:e.x,y:e.y,z:e.z},backgroundColor:K,backgroundOpacity:.9,fontColor:`#111318`,fontSize:11,borderThickness:0});this.measureHandles.push(t),this.viewer.render();return}let[t]=this.measurePoints,n=e;this.measurePoints.push(n);let r=Math.hypot(t.x-n.x,t.y-n.y,t.z-n.z);this.viewer.addLine?this.measureHandles.push(this.viewer.addLine({start:{x:t.x,y:t.y,z:t.z},end:{x:n.x,y:n.y,z:n.z},color:K,dashed:!0})):this.viewer.addCylinder&&this.measureHandles.push(this.viewer.addCylinder({start:{x:t.x,y:t.y,z:t.z},end:{x:n.x,y:n.y,z:n.z},radius:.05,color:K,dashed:!0}));let i={x:(t.x+n.x)/2,y:(t.y+n.y)/2,z:(t.z+n.z)/2};this.measureHandles.push(this.viewer.addLabel(`${r.toFixed(2)} Å`,{position:i,backgroundColor:`#111318`,backgroundOpacity:.85,fontColor:`#F5F5F5`,fontSize:12,borderThickness:0})),this.viewer.render()}_clearMeasurement(){this.viewer&&(this.viewer.removeAllLabels(),this.viewer.removeAllShapes()),this.measurePoints=[],this.measureHandles=[]}_updateInteractionModeUI(){let e=this.interactionMode===`measure`,t=this.element?.querySelector(`#btn-toggle-measure`);t&&(t.classList.toggle(`bg-surface-raised`,e),t.classList.toggle(`text-primary`,e),t.setAttribute(`aria-pressed`,String(e)));let n=this.element?.querySelector(`#viewer-mode-badge`);n&&(n.textContent=e?`Measure: click 2 atoms`:`Inspect mode`,n.className=e?`px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider bg-tertiary/15 border border-tertiary/40 text-tertiary shrink-0`:`px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider bg-surface-raised border border-border-subtle text-secondary shrink-0`)}toggleMeasureMode(){this.interactionMode=this.interactionMode===`measure`?`inspect`:`measure`,this._clearMeasurement(),this._clearInspectLabel(),this._hideInspectorOverlay(),this._updateInteractionModeUI(),this.viewer&&this.viewer.render()}reset(){if(this.structures=[],this.singleModelChains=[],this.hiddenKeys.clear(),this.rmsdDf=null,this.currentRunId=null,this.currentStyle=this.defaultStyle||`cartoon`,this.currentColorScheme=`chain`,this.fastBackboneMode=!1,this.loadedAtomCount=0,this.loadedResidueCount=0,this._initialCameraView=null,this.missenseScoresByPdbId={},this.domainColorsByPdbId={},this.disorderScoresByPdbId={},this.flexibilityScoresByPdbId={},this.paeDomainColorsByPdbId={},this.clinicalVariantTiersByPdbId={},this.interactionMode=`inspect`,this.isSurfaceVisible=!1,this.measurePoints=[],this.measureHandles=[],this.inspectLabelHandle=null,this._hideErrorBanner(),this._hideInspectorOverlay(),this.exitStoryTour(!1),this.isSpinning&&this.viewer&&this.viewer.spin(!1),this.isSpinning=!1,this.isMorphing&&this.viewer&&this.viewer.stopAnimate(),this.isMorphing=!1,this.viewer&&(this.viewer.clear(),this.viewer.render()),this.element){this.element.querySelector(`#ambient-placeholder`).style.display=`flex`;let e=this.element.querySelector(`#chk-fast-backbone`);e&&(e.checked=!1),this._renderEmptyHUD(),this._updateStylePickerUI(),this._updateColorSchemePopoverUI(),this._updateMorphButtonUI(),this._updateInteractionModeUI(),this.element.querySelector(`#btn-toggle-spin`).classList.remove(`bg-surface-raised`,`text-primary`),this.element.querySelector(`#btn-toggle-surface`)?.classList.remove(`bg-surface-raised`,`text-primary`)}}},lc=[{label:`Hemoglobin variants`,pdbIds:[`4HHB`,`2HHB`],tag:`Genetic Mutation`,icon:`bloodtype`,description:`See how a single amino acid substitution alters oxygen-carrying hemoglobin in human blood.`},{label:`Kinase family`,pdbIds:[`1ATP`,`1CDK`],tag:`Drug Discovery`,icon:`medication`,description:`Discover how cancer drug targets switch shapes between active and inactive conformations.`},{label:`Hemoglobin + AlphaFold`,pdbIds:[`4HHB`,`AF-P69905-F1`],tag:`AI vs Wet Lab`,icon:`smart_toy`,description:`Compare an experimental X-ray crystal structure of hemoglobin against DeepMind AlphaFold predicted coordinates.`},{label:`COVID-19 Spike RBD`,pdbIds:[`7KRR`,`7V76`],tag:`Viral Evolution`,icon:`coronavirus`,description:`Compare how viral receptor-binding domain mutations reshape the spike to evade antibody defenses.`}],uc=[{id:`jellyfish-glow`,title:`How a Jellyfish Glows`,pdbId:`1EMA`,tag:`Nature's Lantern`,icon:`flare`,summary:`Fly inside the crystal jellyfish protein (GFP) to find the tiny hidden lightbulb.`,chapters:[{title:`1. The Glowing Soda Can`,kidStory:`Meet GFP! It looks like a tiny protective soda can woven from 11 flat ribbons. Crystal jellyfish use it to flash bright green light in the dark ocean.`,deepDive:`11-stranded beta-barrel architecture (PDB: 1EMA) forming an extraordinarily stable cylinder ~4.2 nm tall and ~2.4 nm wide.`,cameraAction:{style:`cartoon`,colorScheme:`spectrum`,zoomAll:!0,showHetatms:!0}},{title:`2. The Secret Lightbulb Inside`,kidStory:`Look right inside the middle of the can! Three amino-acid bricks folded together and baked themselves into a glowing neon ring (the chromophore).`,deepDive:`Autocatalytic cyclization and oxidation of Ser65-Tyr66-Gly67 (HETATM CRO 66) creates a conjugated p-hydroxybenzylideneimidazolinone fluorophore.`,cameraAction:{style:`cartoon`,colorScheme:`chain`,focusHetatm:`CRO`,fallbackResi:[65,66,67],chain:`A`,ghostOpacity:.25}},{title:`3. The Water-Proof Shield`,kidStory:`If ocean water bumped into that tiny lightbulb, the glow would fizzle out! The tight barrel acts like a glass lantern shield to keep water out.`,deepDive:`Solvent exclusion inside the rigid beta-can prevents non-radiative vibrational quenching of the excited-state fluorophore, yielding high quantum efficiency.`,cameraAction:{style:`cartoon`,colorScheme:`secondary`,zoomAll:!0,surface:!0}}]},{id:`sickle-cell-mystery`,title:`Why 1 Tiny Brick Causes Sickle Cell`,pdbId:`2HBS`,tag:`Medical Detective`,icon:`bloodtype`,summary:`Zoom into human blood hemoglobin to see how 1 swapped building block changes red blood cells.`,chapters:[{title:`1. Your Blood’s Oxygen Truck`,kidStory:`Every red blood cell carries 270 million of these Hemoglobin trucks! Its 4 colorful subunits grab oxygen in your lungs and deliver it to your muscles.`,deepDive:`Deoxyhemoglobin S tetramer (PDB: 2HBS; α2β2 assembly shown in asymmetric unit) with iron-protoporphyrin IX (HEM) prosthetic groups.`,cameraAction:{style:`cartoon`,colorScheme:`chain`,zoomAll:!0,showHetatms:!0}},{title:`2. The Iron Oxygen-Magnet (Heme)`,kidStory:`See those flat ring cushions tucked inside? Each one holds a single iron atom — that iron is why your blood is bright red!`,deepDive:`Ferrous heme (HEM) coordinates O2 reversibly via the proximal histidine; cooperative T↔R allosteric transitions regulate oxygen affinity.`,cameraAction:{style:`cartoon`,colorScheme:`chain`,focusHetatm:`HEM`,fallbackResi:[58,87,92],chain:`A`,ghostOpacity:.28}},{title:`3. One Sticky Brick on the Outside (Valine 6)`,kidStory:`Out of 574 bricks, just ONE outside brick swapped from water-loving to greasy (Valine 6)! Like Velcro, it makes hemoglobin trucks stick into stiff rods.`,deepDive:`The β-globin E6V missense mutation (ClinVar Pathogenic) exposes a hydrophobic Val6 patch on the surface that docks into an adjacent tetramer’s Phe85/Leu88 pocket, driving polymerization.`,cameraAction:{style:`cartoon`,colorScheme:`hydrophobicity`,focusResi:[6],chain:`B`,ghostOpacity:.3}}]},{id:`medicine-lock-and-key`,title:`How Medicine Fits Like a Key in a Lock`,pdbId:`1ATP`,tag:`Drug Design`,icon:`vpn_key`,summary:`Explore a real cellular master-switch (Protein Kinase) and see where cancer medicines park.`,chapters:[{title:`1. A Two-Jaw Molecular Switch`,kidStory:`This protein is a Kinase — a tiny switch with a top jaw and a bottom jaw that tells cells when to grow and divide.`,deepDive:`Catalytic subunit of cAMP-dependent protein kinase (PKA, PDB: 1ATP) showing the conserved bilobal N-lobe (beta-rich) and C-lobe (alpha-helical) fold.`,cameraAction:{style:`cartoon`,colorScheme:`secondary`,zoomAll:!0,showHetatms:!0}},{title:`2. Inside the Battery Cave (ATP)`,kidStory:`Zoom into the hinge between the jaws! A glowing fuel molecule called ATP parks right inside this cave to power the switch ON.`,deepDive:`ATP and two Mn2+ ions sit inside the deep cleft between the glycine-rich P-loop and the catalytic DFG/HRD motifs.`,cameraAction:{style:`cartoon`,colorScheme:`chain`,focusHetatm:`ATP`,fallbackResi:[49,50,57,72,166,184],chain:`E`,ghostOpacity:.25}},{title:`3. Designing a Medicine Decoy Key`,kidStory:`In some cancers, this switch gets stuck ON! Scientists design decoy keys (medicines) that fit into this exact cave so ATP cannot turn it on.`,deepDive:`ATP-competitive kinase inhibitors (e.g., imatinib, gefitinib) exploit shape complementarity and hinge H-bonds inside this conserved pocket.`,cameraAction:{style:`cartoon`,colorScheme:`hydrophobicity`,focusHetatm:`ATP`,fallbackResi:[72,166,184],chain:`E`,ghostOpacity:.35,surface:!0}}]},{id:`caffeine-brain-antenna`,title:`Why Coffee Wakes Up Your Brain`,pdbId:`3RFM`,tag:`Everyday Science`,icon:`local_cafe`,summary:`Zoom into the exact brain antenna where a caffeine molecule parks to block sleepiness.`,chapters:[{title:`1. Your Brain’s Sleepiness Antenna`,kidStory:`These 7 tall spiral pillars sit right across the wall of your brain cells! Normally, a "time-to-sleep" messenger docks at the top.`,deepDive:`Human Adenosine A2A G-protein-coupled receptor (GPCR, PDB: 3RFM) displaying the canonical 7-transmembrane alpha-helical bundle.`,cameraAction:{style:`cartoon`,colorScheme:`spectrum`,zoomAll:!0,showHetatms:!0}},{title:`2. Caffeine Steals the Parking Spot!`,kidStory:`Look at that tiny flat molecule parked near the top! That is real Caffeine — it sneaks into the spot without pressing the "sleepy" button!`,deepDive:`Co-crystallized caffeine (HETATM CFF) acts as a competitive antagonist inside the orthosteric ligand-binding pocket (Asn253 / Phe168 π-stacking).`,cameraAction:{style:`cartoon`,colorScheme:`chain`,focusHetatm:`CFF`,fallbackResi:[168,253,277],chain:`A`,ghostOpacity:.25}}]}];function q(e,t=`Domains / families`){return e?.length?`
        <div class="flex flex-col gap-2">
            ${t?`<span class="eyebrow">${j(t)}</span>`:``}
            ${e.map((e,t)=>`
                <div class="flex justify-between items-center py-1.5 border-b border-border-subtle">
                    <span class="font-body-sm">${j(e.name)} <span class="text-secondary text-[11px]">(${j(e.type)})</span></span>
                    <span class="flex items-center gap-3">
                        ${e.neighbor_count==null?``:`<span class="font-mono text-[11px] text-secondary">${j(e.neighbor_count)} neighbors</span>`}
                        ${e.highlight_chains?`<button type="button" class="domain-highlight-btn font-label-sm text-label-sm text-accent hover:underline" data-domain-index="${t}" aria-label="Highlight ${j(e.name||`domain`)} in 3D">Highlight in 3D</button>`:``}
                    </span>
                </div>
            `).join(``)}
        </div>
    `:``}function dc(e,t=`UniProt features`,n=`feature-highlight-btn`,r=15){if(!e?.length)return``;let i=e.length-r,a=j(n);return`
        <div class="flex flex-col gap-2">
            ${t?`<span class="eyebrow">${j(t)}</span>`:``}
            ${e.map((e,t)=>`
                <div class="flex justify-between items-center py-1.5 border-b border-border-subtle${t>=r?` hidden feature-overflow-row`:``}" ${t>=r?`data-feature-overflow-group="${a}"`:``}>
                    <span class="font-body-sm">${j(e.type)}${e.description?` <span class="text-secondary text-[11px]">(${j(e.description)})</span>`:``} <span class="font-mono text-[11px] text-secondary">${e.start===e.end?j(e.start):`${j(e.start)}-${j(e.end)}`}</span></span>
                    ${e.highlight_chains?`<button type="button" class="${a} font-label-sm text-label-sm text-accent hover:underline" data-feature-index="${t}" aria-label="Highlight ${j(e.type||`feature`)} in 3D">Highlight in 3D</button>`:``}
                </div>
            `).join(``)}
            ${i>0?`<button type="button" class="feature-show-all-btn font-label-sm text-label-sm text-accent hover:underline self-start" data-feature-overflow-group="${a}">Show all ${e.length}</button>`:``}
        </div>
    `}function el(e){return`${e.code||`?`}${e.resi??`?`} (${e.reference_pdb_id||`?`} chain ${e.chain||`?`})${e.roles_summary?` - ${e.roles_summary}`:``}`}function tl(e,t=`Catalytic sites (M-CSA)`){return e?.length?`
        <div class="flex flex-col gap-2">
            ${t?`<span class="eyebrow">${j(t)}</span>`:``}
            ${e.map(e=>{let t=j((e.residues||[]).map(el).join(`; `)),n=e.ec_numbers?.length?` <span class="font-mono text-secondary text-[11px]">(EC ${j(e.ec_numbers.join(`, `))})</span>`:``;return`
                <div class="flex flex-col gap-1 py-1.5 border-b border-border-subtle">
                    <span class="font-body-sm">${j(e.enzyme_name)}${n}</span>
                    <span class="font-body-sm text-[11px] text-secondary">
                        ${t}
                    </span>
                </div>
            `}).join(``)}
        </div>
    `:``}var nl={molecular_function:`Molecular function`,biological_process:`Biological process`,cellular_component:`Cellular component`},rl=[`molecular_function`,`biological_process`,`cellular_component`];function J(e,t=`GO terms`){if(!e?.length)return``;let n=new Map;for(let t of e){let e=t.aspect||`unspecified`;n.has(e)||n.set(e,[]),n.get(e).push(t)}let r=[...rl.filter(e=>n.has(e)),...[...n.keys()].filter(e=>!rl.includes(e))];return`
        <div class="flex flex-col gap-3">
            ${t?`<span class="eyebrow">${j(t)}</span>`:``}
            ${r.map(e=>`
                <div class="flex flex-col gap-1">
                    <span class="font-label-sm text-[11px] text-secondary uppercase tracking-wider">${j(nl[e]||(e===`unspecified`?`Unspecified aspect`:e))}</span>
                    ${n.get(e).map(e=>`
                        <div class="flex justify-between items-center py-1.5 border-b border-border-subtle">
                            <span class="font-body-sm">${j(e.name||e.id)}</span>
                            ${e.neighbor_count==null?``:`<span class="font-mono text-[11px] text-secondary">${j(e.neighbor_count)} neighbors</span>`}
                        </div>
                    `).join(``)}
                </div>
            `).join(``)}
        </div>
    `}var il=/[ \t]*\((PubMed:\d+(?:,[ \t]*PubMed:\d+)*)\)/g;function al(e){if(!e)return``;let t=[];return`<div class="font-body-sm text-primary py-2">${j(e).replace(il,(e,n)=>{let r=n.match(/\d+/g);return r?(t.push(...r),``):e}).trim()}${t.length?`
            <details class="mt-1">
                <summary class="font-label-sm text-label-sm text-accent cursor-pointer select-none">${t.length} reference${t.length===1?``:`s`}</summary>
                <div class="flex flex-col gap-1 pt-1">
                    ${t.map(e=>`<a href="https://pubmed.ncbi.nlm.nih.gov/${e}/" target="_blank" rel="noopener noreferrer" class="font-body-sm text-[11px] text-accent hover:underline">PubMed:${e}</a>`).join(``)}
                </div>
            </details>
        `:``}</div>`}var ol=/^\d[A-Z0-9]{3}$/,sl=/^AF-[A-Z0-9]+-F\d+(-V\d+)?$/,cl=/^ESM-MGYP\d+$/,ll=/(AF-[A-Z0-9]+-F\d+)/i,ul=/\b(MGYP\d{8,})\b/i,dl=/^cath\|[^|]+\|(\d[a-z0-9]{3})([a-z0-9])\d*/i,eu=/^(\d[a-z0-9]{3})([a-z])\d{2}$/i,tu=/^(\d[a-z0-9]{3})(?:-assembly\d+)?(?:\.(?:cif|pdb)(?:\.gz)?)?(?:[_:-]([a-z0-9]+))?$/i;function Y(e,t=null){return ol.test(e)||sl.test(e)||cl.test(e)?{pdbId:e,chain:t}:null}var nu=[function(e){let t=ll.exec(e);return t?Y(t[1].toUpperCase()):null},function(e){let t=ul.exec(e);return t?Y(`ESM-${t[1].toUpperCase()}`):null},function(e){let t=dl.exec(e);if(!t)return null;let n=t[2]===`0`?null:t[2].toUpperCase();return Y(t[1].toUpperCase(),n)},function(e){let t=eu.exec(e);return t?Y(t[1].toUpperCase(),t[2].toUpperCase()):null},function(e){let t=tu.exec(e);if(!t)return null;let n=t[2]||``,r=/^[A-Za-z0-9]{1,4}$/.test(n)?n:null;return Y(t[1].toUpperCase(),r)}];function ru(e){if(typeof e!=`string`)return null;let t=e.trim().split(/\s+/)[0];if(!t)return null;for(let e of nu){let n=e(t);if(n)return n}return null}function iu(e,t=null,n=3){if(!Array.isArray(e))return[];let r=(t||``).trim().toUpperCase(),i=new Set(r?[r]:[]),a=[];for(let t of e){if(a.length>=n)break;let e=ru(t?.target);e&&!i.has(e.pdbId)&&(i.add(e.pdbId),a.push(e))}return a}var au={pdb:`PDB`,alphafold:`AlphaFold`,swissmodel:`SWISS-MODEL`,esmfold:`ESMFold`,upload:`Uploaded`},ou=[{key:`public`,label:`Public`},{key:`student`,label:`Student`},{key:`researcher`,label:`Researcher`}],X=[{key:`pdb100`,label:`PDB`,hint:`Experimentally solved structures`,annotatable:!0,default:!0},{key:`afdb50`,label:`AlphaFold DB`,hint:`50%-redundancy-reduced`,annotatable:!0,default:!0},{key:`afdb-swissprot`,label:`AlphaFold DB (SwissProt)`,hint:`Reviewed UniProt entries only`,annotatable:!0,default:!1},{key:`afdb-proteome`,label:`AlphaFold DB (Proteomes)`,hint:`Full reference proteomes`,annotatable:!0,default:!1},{key:`cath50`,label:`CATH`,hint:`Structural domain classification`,annotatable:!0,default:!1},{key:`BFVD`,label:`BFVD`,hint:`Big Fantastic Virus Database`,annotatable:!0,default:!1},{key:`bfmd`,label:`BFMD`,hint:`Big Fantastic Metagenomics Database`,annotatable:!0,default:!1},{key:`mgnify_esm30`,label:`MGnify / ESM Atlas`,hint:`Metagenomic 'dark matter' proteins`,annotatable:!1,default:!1},{key:`gmgcl_id`,label:`GMGC`,hint:`Global Microbial Gene Catalog`,annotatable:!0,default:!1}],su=class{element=null;isRunning=!1;statusText=null;_activeRunToken=0;detailLevel=`student`;results=null;pdbId=null;selectedDatabases=new Set(X.filter(e=>e.default).map(e=>e.key));constructor(e={}){this.onClose=e.onClose||(()=>{}),this.onPreviewHit=e.onPreviewHit||null,this.onAddHit=e.onAddHit||null,this.onSuperimposeTopHits=e.onSuperimposeTopHits||null,this.getSelectedPDBs=e.getSelectedPDBs||(()=>[]);let t={explorer:`public`,student:`student`,researcher:`researcher`};this.detailLevel=t[I()]||`student`,this._unsubscribeMode=L(e=>{let n=t[e]||`student`;this.detailLevel!==n&&(this.detailLevel=n,this.results&&this.element&&this.renderResults(this.results))})}render(){let e=document.createElement(`div`);return e.className=`flex flex-col gap-4 p-4 rounded-md bg-surface-raised border border-border-subtle`,e.id=`discovery-panel-container`,e.innerHTML=`
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-[18px] text-accent">travel_explore</span>
                    <span class="font-label-md text-label-md">Discover: <span id="discovery-panel-pdbid" class="font-mono">${j(this.pdbId||``)}</span></span>
                </div>
                <button id="discovery-panel-close-btn" class="text-secondary hover:text-primary" aria-label="Close">
                    <span class="material-symbols-outlined text-[18px]">close</span>
                </button>
            </div>

            <p class="font-body-sm text-secondary max-w-[560px]">
                Searches this structure against Foldseek's structural databases to find known
                proteins with a similar fold, and shows what's known about them - structure is
                conserved far longer than sequence, so this can find connections sequence search misses.
            </p>

            <details id="discover-db-picker" class="group">
                <summary class="font-body-sm text-[11px] text-secondary cursor-pointer select-none hover:text-primary w-fit">
                    Databases: <span id="discover-db-summary" class="font-mono"></span>
                    <span class="material-symbols-outlined text-[14px] align-middle group-open:rotate-180 transition-transform">expand_more</span>
                </summary>
                <div class="flex flex-col gap-2 pt-3">
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        ${X.map(e=>`
                            <label class="flex items-start gap-2 p-2 rounded-sm border border-border-subtle bg-surface hover:border-border cursor-pointer">
                                <input type="checkbox" data-db="${e.key}" class="discover-db-checkbox mt-0.5" ${this.selectedDatabases.has(e.key)?`checked`:``} />
                                <span class="flex flex-col">
                                    <span class="font-label-sm text-label-sm">${e.label}${e.annotatable?``:` <span class="text-secondary" title="Hits shown, but no domain/GO annotation yet">*</span>`}</span>
                                    <span class="font-body-sm text-[10px] text-secondary">${e.hint}</span>
                                </span>
                            </label>
                        `).join(``)}
                    </div>
                    <p class="font-body-sm text-[10px] text-secondary">* Hits from these databases are shown but don't yet resolve to functional annotations.</p>
                    <details class="webhook-disclosure group">
                        <summary class="flex items-center gap-1 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden w-fit">
                            <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-90">chevron_right</span>
                            <span>Advanced: Webhook notification when job finishes (optional)</span>
                        </summary>
                        <div class="pt-2 pl-4">
                            <input id="discover-webhook-url" type="url" aria-label="Webhook URL for discovery job notification" placeholder="https://..." class="w-full max-w-[320px] bg-surface border border-border rounded-md px-2 py-1 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" />
                        </div>
                    </details>
                    <button id="discover-rerun-btn" class="btn-secondary self-start px-4 py-1.5 rounded-sm font-label-sm text-label-sm">Search again</button>
                </div>
            </details>

            <div id="discover-status" class="hidden font-body-sm text-secondary flex items-center gap-2">
                <span id="discover-status-icon" class="animate-spin material-symbols-outlined text-[16px]">sync</span>
                <span id="discover-status-text"></span>
            </div>
            <div id="discover-error" class="hidden font-body-sm text-error"></div>
            <div id="discover-results"></div>

            <p class="font-body-sm text-[11px] text-secondary border-t border-border-subtle pt-4">
                Structural search via <a href="https://search.foldseek.com/search" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">Foldseek</a>.
                Functional annotations via EMBL-EBI's
                <a href="https://www.ebi.ac.uk/interpro/" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">InterPro</a>,
                <a href="https://www.ebi.ac.uk/QuickGO/" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">QuickGO</a>, and
                <a href="https://www.ebi.ac.uk/pdbe/" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">PDBe SIFTS</a>,
                <a href="https://string-db.org/" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">STRING</a>,
                <a href="https://reactome.org/" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">Reactome</a>, and
                <a href="https://gmgc.embl.de/" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">GMGC</a>.
                Results are computational inferences from structural similarity, not experimentally confirmed
                function - see each service's own terms of use for details.
            </p>
        `,this.element=e,this.element.querySelector(`#discovery-panel-close-btn`).addEventListener(`click`,()=>this.onClose()),this.element.querySelector(`#discover-rerun-btn`).addEventListener(`click`,()=>{this.runFor(this.pdbId)}),this.element.querySelectorAll(`.discover-db-checkbox`).forEach(e=>{e.addEventListener(`change`,()=>{e.checked?this.selectedDatabases.add(e.dataset.db):this.selectedDatabases.delete(e.dataset.db),this.updateDbSummary()})}),this.updateDbSummary(),this.isRunning?(this.setRunning(!0),this.setStatus(this.statusText||`Searching Foldseek structural databases...`)):this.results&&(this.syncDbCheckboxes(this.results.databases_searched),this.renderResults()),e}setStatus(e){this.statusText=e||null;let t=this.element?.querySelector(`#discover-status`);t&&(e?(this.element.querySelector(`#discover-status-text`).textContent=e,t.classList.remove(`hidden`)):t.classList.add(`hidden`))}setError(e){let t=this.element?.querySelector(`#discover-error`);t&&(e?(t.textContent=e,t.classList.remove(`hidden`)):t.classList.add(`hidden`))}setRunning(e){this.isRunning=e;let t=this.element?.querySelector(`#discover-rerun-btn`);t&&(t.disabled=e)}updateDbSummary(){let e=this.element.querySelector(`#discover-db-summary`);if(!e)return;let t=this.selectedDatabases.size,n=X.length;e.textContent=t===n?`all`:`${t} of ${n} selected`}syncDbCheckboxes(e){if(!this.element||!Array.isArray(e))return;let t=e.filter(e=>X.some(t=>t.key===e));t.length!==0&&(this.selectedDatabases=new Set(t),this.element.querySelectorAll(`.discover-db-checkbox`).forEach(e=>{e.checked=this.selectedDatabases.has(e.dataset.db)}),this.updateDbSummary())}statusMessageForJob(e){return e===`queued`?`Queued - Foldseek's search API is shared and rate-limited across all users, so this may wait a moment before starting.`:`Searching Foldseek structural databases... this can take a minute or two.`}async runFor(e){if(this.pdbId=e,this.element&&(this.element.querySelector(`#discovery-panel-pdbid`).textContent=e),this.selectedDatabases.size===0){this.setError(`Select at least one database to search.`);return}let t=++this._activeRunToken;this.setError(null),this.setRunning(!0),this.element&&(this.element.querySelector(`#discover-results`).innerHTML=``),this.setStatus(this.statusMessageForJob(`queued`));try{let n=this.element?.querySelector(`#discover-webhook-url`)?.value.trim(),r=n?await ae(e,Array.from(this.selectedDatabases),n):await ae(e,Array.from(this.selectedDatabases));if(t!==this._activeRunToken)return;let i=await D(r.job_id,{onTick:e=>{t===this._activeRunToken&&this.setStatus(this.statusMessageForJob(e.status))}});if(t!==this._activeRunToken)return;if(i.status===`failed`)throw Error(i.error||`Discovery pipeline failed.`);this.results=i.results,this.setStatus(null),this.renderResults()}catch(e){if(t!==this._activeRunToken)return;console.error(`Discovery run failed:`,e),this.setError(e.message),this.setStatus(null)}finally{t===this._activeRunToken&&this.setRunning(!1)}}setDetailLevel(e){this.detailLevel=e,this.results&&this.renderResults()}loadSavedResults(e){this.results=e,this.pdbId=e?e.pdb_id:null;let t={explorer:`public`,student:`student`,researcher:`researcher`};this.detailLevel=t[I()]||`student`,this.element&&(e&&(this.element.querySelector(`#discovery-panel-pdbid`).textContent=e.pdb_id),e&&this.syncDbCheckboxes(e.databases_searched),this.setError(null),this.setStatus(null),this.renderResults())}renderResults(){let e=this.element.querySelector(`#discover-results`);if(!e||(e.innerHTML=``,!this.results))return;let t=this.results,n=t.annotations,r=au[t.source]||`PDB`,i=document.createElement(`div`);i.className=`flex flex-col gap-4 border-t border-border pt-6`;let a=document.createElement(`div`);a.className=`flex items-center justify-between flex-wrap gap-3`;let o=document.createElement(`div`);o.className=`flex items-center gap-2`;let s=document.createElement(`span`);s.className=`font-headline-sm text-body-md font-bold text-primary font-mono`,s.textContent=t.pdb_id;let c=document.createElement(`span`);c.className=`px-1.5 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[10px] text-secondary uppercase source-badge`,c.textContent=r;let l=document.createElement(`span`);l.className=`font-body-sm text-[11px] text-secondary`,l.textContent=`${t.hit_count} structural matches (${(t.databases_searched||[]).join(`, `)})`,o.appendChild(s),o.appendChild(c),o.appendChild(l);let u=document.createElement(`div`);if(u.className=`flex gap-1 p-1 rounded-md bg-surface border border-border-subtle w-fit`,ou.forEach(e=>{let t=document.createElement(`button`);t.type=`button`,t.dataset.level=e.key,t.className=`detail-level-btn px-3 py-1 rounded-md font-label-sm text-label-sm transition-colors ${this.detailLevel===e.key?`bg-accent-muted text-accent`:`text-secondary hover:text-primary`}`,t.textContent=e.label,t.addEventListener(`click`,()=>this.setDetailLevel(e.key)),u.appendChild(t)}),a.appendChild(o),a.appendChild(u),i.appendChild(a),t.id){let e=document.createElement(`div`);e.className=`flex gap-4`,[{href:di(t.id),icon:`description`,label:`Download Report`},{href:ea(t.id),icon:`data_object`,label:`Download JSON`},{href:ta(t.id),icon:`format_quote`,label:`Export Citations`}].forEach(t=>{let n=document.createElement(`a`);n.href=t.href,n.target=`_blank`,n.rel=`noopener noreferrer`,n.className=`flex items-center gap-1 font-label-sm text-label-sm text-secondary hover:text-primary transition-colors`;let r=document.createElement(`span`);r.className=`material-symbols-outlined text-[16px]`,r.textContent=t.icon,n.appendChild(r),n.appendChild(document.createTextNode(t.label)),e.appendChild(n)}),i.appendChild(e)}let d=document.createElement(`div`);this.renderCompareBridgeInto(i,t.hits),this.renderBodyInto(d,t,n),i.appendChild(d),e.appendChild(i)}renderCompareBridgeInto(e,t){if(!this.onSuperimposeTopHits)return;let n=iu(t,this.pdbId,3);if(n.length===0)return;let r=document.createElement(`div`);r.id=`discover-compare-bridge`,r.className=`flex flex-wrap items-center justify-between gap-3 p-3 rounded-md bg-surface border border-accent/30`;let i=document.createElement(`div`);i.className=`flex flex-col gap-0.5`;let a=document.createElement(`span`);a.className=`font-label-sm text-label-sm text-primary font-semibold`,a.textContent=`Ready to test fold conservation in 3D?`;let o=document.createElement(`span`);o.className=`font-body-sm text-[11px] text-secondary`,o.textContent=`Superimpose ${this.pdbId} against ${n.map(e=>e.pdbId).join(`, `)} with Mustang.`,i.appendChild(a),i.appendChild(o);let s=document.createElement(`button`);s.type=`button`,s.id=`discover-superimpose-top-btn`,s.className=`btn-primary px-3.5 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1.5 shrink-0`;let c=document.createElement(`span`);c.className=`material-symbols-outlined text-[16px]`,c.textContent=`compare`;let l=n.length>1?`${n.length} Matches`:`Match`;s.appendChild(c),s.appendChild(document.createTextNode(`Superimpose Top ${l}`)),s.addEventListener(`click`,()=>{s.disabled=!0,this.onSuperimposeTopHits(this.pdbId,n)}),r.appendChild(i),r.appendChild(s),e.appendChild(r)}syncWorkspaceSelection(){if(!this.element)return;let e=new Set((this.getSelectedPDBs()||[]).map(e=>String(e).toUpperCase()));this.element.querySelectorAll(`.discover-hit-add-btn`).forEach(t=>{let n=t.dataset.pdbId,r=n&&e.has(n);t.disabled=!!r,t.textContent=r?`Added`:`+ Add`})}renderBodyInto(e,t,n){!n||n.annotated_neighbor_count===0?(this.renderEmptyAnnotationsInto(e,t),this.detailLevel===`researcher`&&t.hits?.length&&this.renderHitTableInto(e,t.hits)):this.detailLevel===`researcher`?this.renderResearcherViewInto(e,n):n.high_confidence_annotated_count===0?this.renderLowConfidenceMessageInto(e,n):this.detailLevel===`public`?this.renderPublicViewInto(e,n):this.renderStudentViewInto(e,n)}renderEmptyAnnotationsInto(e,t){let n=document.createElement(`div`);n.className=`py-6 text-center text-secondary font-body-sm`,n.textContent=t.hit_count>0?`Found ${t.hit_count} structural matches, but none could be resolved to a protein with known functional annotations yet.`:`No structural matches were found in the searched databases.`,e.appendChild(n)}renderLowConfidenceMessageInto(e,t){let n=document.createElement(`div`);n.className=`py-6 text-center text-secondary font-body-sm max-w-[480px] mx-auto`,n.textContent=`Found ${t.annotated_neighbor_count} structurally similar protein(s) with known functional annotations, but none matched with high enough structural confidence (Foldseek probability ≥ ${t.min_confident_probability}) to state a reliable function hypothesis here. Switch to the Researcher view to see the raw data and judge for yourself.`,e.appendChild(n)}renderPublicViewInto(e,t){let n=t.high_confidence_top_domains[0],r=t.high_confidence_top_go_terms[0],i=document.createElement(`div`);if(i.className=`p-4 rounded-md bg-surface border border-border-subtle font-body-md leading-relaxed`,i.appendChild(document.createTextNode(`This structure looks similar to `)),n){i.appendChild(document.createTextNode(`known `));let e=document.createElement(`strong`);e.textContent=n.name,i.appendChild(e),i.appendChild(document.createTextNode(`-type proteins`))}else i.appendChild(document.createTextNode(`proteins with a known function`));if(r){i.appendChild(document.createTextNode(`, which are typically involved in `));let e=document.createElement(`strong`);e.textContent=r.name,i.appendChild(e)}i.appendChild(document.createTextNode(`. This is a computational inference based on structural similarity, not a confirmed experimental result.`)),e.appendChild(i)}renderStudentViewInto(e,t){let n=t.high_confidence_top_domains[0],r=t.high_confidence_top_go_terms[0],i=document.createElement(`div`);i.className=`flex flex-col gap-4`;let a=document.createElement(`div`);a.className=`p-4 rounded-md bg-surface border border-border-subtle font-body-md leading-relaxed flex flex-col gap-3`;let o=document.createElement(`p`);o.appendChild(document.createTextNode(`Out of ${t.neighbors_considered} of the most confident structural neighbors, `));let s=document.createElement(`strong`);if(s.textContent=t.high_confidence_annotated_count,o.appendChild(s),o.appendChild(document.createTextNode(` matched a protein with known functional annotations at high enough structural confidence (Foldseek probability ≥ ${t.min_confident_probability}).`)),a.appendChild(o),n){let e=document.createElement(`p`);e.appendChild(document.createTextNode(`The most common protein family among these neighbors is `));let r=document.createElement(`strong`);r.textContent=n.name,e.appendChild(r),e.appendChild(document.createTextNode(` (seen in ${n.neighbor_count} of ${t.high_confidence_annotated_count} confidently-matched neighbors). Because structural fold is conserved much longer than sequence identity over evolution, a strong structural match to a known family is meaningful evidence for shared function - even in cases where sequence similarity alone wouldn't have found the connection.`)),a.appendChild(e)}else if(r){let e=document.createElement(`p`);e.appendChild(document.createTextNode(`No single protein family dominates, but a common thread across these neighbors is `));let n=document.createElement(`strong`);n.textContent=r.name,e.appendChild(n),e.appendChild(document.createTextNode(` (seen in ${r.neighbor_count} of ${t.high_confidence_annotated_count} confidently-matched neighbors) - a shared Gene Ontology annotation that's meaningful evidence for function even without a matching domain family.`)),a.appendChild(e)}i.appendChild(a);let c=q(t.high_confidence_top_domains,`Common domains / families`);if(c){let e=document.createElement(`div`);e.innerHTML=c,i.appendChild(e)}let l=J(t.high_confidence_top_go_terms,`Common GO terms`);if(l){let e=document.createElement(`div`);e.innerHTML=l,i.appendChild(e)}if(this.results?.hits?.length){let e=document.createElement(`details`);e.className=`group border-t border-border-subtle pt-2`;let t=document.createElement(`summary`);t.className=`cursor-pointer select-none font-label-sm text-label-sm text-secondary hover:text-primary inline-flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden`;let n=document.createElement(`span`);n.className=`material-symbols-outlined text-[15px] transition-transform group-open:rotate-90`,n.textContent=`chevron_right`,t.appendChild(n),t.appendChild(document.createTextNode(`Inspect top structural matches & add to workspace`));let r=document.createElement(`div`);r.className=`pt-2`,this.renderHitTableInto(r,this.results.hits),e.appendChild(t),e.appendChild(r),i.appendChild(e)}e.appendChild(i)}renderResearcherViewInto(e,t){let n=document.createElement(`div`);n.className=`flex flex-col gap-4`;let r=document.createElement(`div`);r.className=`grid grid-cols-2 sm:grid-cols-4 gap-4`,r.innerHTML=`
            <div class="stat-row"><span class="stat-key">Total hits</span><span class="stat-value"></span></div>
            <div class="stat-row"><span class="stat-key">Candidates examined</span><span class="stat-value"></span></div>
            <div class="stat-row"><span class="stat-key">Resolvable to UniProt</span><span class="stat-value"></span></div>
            <div class="stat-row"><span class="stat-key">Annotated neighbors</span><span class="stat-value"></span></div>
        `;let i=r.querySelectorAll(`.stat-value`);i[0].textContent=t.total_hit_count,i[1].textContent=t.candidates_examined,i[2].textContent=`${t.resolvable_hit_count} / ${t.candidates_examined}`,i[3].textContent=`${t.annotated_neighbor_count} / ${t.neighbors_considered}`,n.appendChild(r);let a=document.createElement(`div`);a.className=`grid grid-cols-1 sm:grid-cols-3 gap-4`,a.innerHTML=`
            <div class="stat-row"><span class="stat-key">With STRING interactions</span><span class="stat-value"></span></div>
            <div class="stat-row"><span class="stat-key">With Reactome pathways</span><span class="stat-value"></span></div>
            <div class="stat-row"><span class="stat-key">High-confidence</span><span class="stat-value"></span></div>
        `;let o=a.querySelectorAll(`.stat-value`);o[0].textContent=t.neighbors_with_interactions_count,o[1].textContent=t.neighbors_with_pathways_count,o[2].textContent=`${t.high_confidence_annotated_count} / ${t.annotated_neighbor_count}`,n.appendChild(a);let s=q(t.top_domains,`Common domains / families`);if(s){let e=document.createElement(`div`);e.innerHTML=s,n.appendChild(e)}let c=J(t.top_go_terms,`Common GO terms`);if(c){let e=document.createElement(`div`);e.innerHTML=c,n.appendChild(e)}this.renderInteractionsAndPathwaysInto(n,t),this.renderHitTableInto(n,this.results.hits),e.appendChild(n)}renderInteractionsAndPathwaysInto(e,t){let n=t.per_neighbor.filter(e=>e.string_partners.length>0||e.reactome_pathways.length>0);if(!n.length)return;let r=document.createElement(`div`);r.className=`flex flex-col gap-2`;let i=document.createElement(`span`);i.className=`font-label-md text-label-md text-secondary uppercase tracking-wider`,i.textContent=`Interactions & pathways (per neighbor)`,r.appendChild(i),n.forEach(e=>{let t=document.createElement(`div`);t.className=`flex flex-col gap-1 py-1.5 border-b border-border-subtle`;let n=document.createElement(`span`);if(n.className=`font-mono text-[11px] text-secondary`,n.textContent=(e.target||``).slice(0,60),t.appendChild(n),e.string_partners.length){let n=document.createElement(`span`);n.className=`font-body-sm text-[12px]`,n.textContent=`STRING partners: ${e.string_partners.map(e=>e.partner_name).join(`, `)}`,t.appendChild(n)}if(e.reactome_pathways.length){let n=document.createElement(`span`);n.className=`font-body-sm text-[12px]`,n.textContent=`Reactome pathways: ${e.reactome_pathways.map(e=>e.name).join(`, `)}`,t.appendChild(n)}r.appendChild(t)}),e.appendChild(r)}renderHitTableInto(e,t){if(!t||!t.length)return;let n=document.createElement(`div`);n.className=`flex flex-col gap-2`;let r=document.createElement(`span`);r.className=`font-label-md text-label-md text-secondary uppercase tracking-wider`,r.textContent=`Top structural matches`,n.appendChild(r);let i=document.createElement(`div`);i.className=`overflow-x-auto`;let a=!!(this.onPreviewHit||this.onAddHit),o=document.createElement(`table`);o.className=`w-full text-left font-body-sm text-[12px]`,o.innerHTML=`
            <thead>
                <tr class="text-secondary border-b border-border-subtle">
                    <th class="py-1.5 pr-4">Target</th>
                    <th class="py-1.5 pr-4">Prob</th>
                    <th class="py-1.5 pr-4">E-value</th>
                    <th class="py-1.5 pr-4">Seq ID</th>
                    ${a?`<th class="py-1.5 text-right">Compare</th>`:``}
                </tr>
            </thead>
            <tbody></tbody>
        `;let s=o.querySelector(`tbody`),c=new Set((this.getSelectedPDBs()||[]).map(e=>String(e).toUpperCase())),l=e=>{let t=Number.parseFloat(e);return Number.isFinite(t)?t:1e9};[...t].sort((e,t)=>l(e.eval)-l(t.eval)).slice(0,20).forEach(e=>{let t=document.createElement(`tr`);t.className=`border-b border-border-subtle`;let n=document.createElement(`td`);n.className=`py-1.5 pr-4 font-mono`,n.textContent=(e.target||``).slice(0,60);let r=document.createElement(`td`);r.className=`py-1.5 pr-4 font-mono`,r.textContent=typeof e.prob==`number`?e.prob.toFixed(3):e.prob;let i=document.createElement(`td`);i.className=`py-1.5 pr-4 font-mono`,i.textContent=e.eval;let o=document.createElement(`td`);o.className=`py-1.5 pr-4 font-mono`,o.textContent=e.seqId,t.appendChild(n),t.appendChild(r),t.appendChild(i),t.appendChild(o),a&&t.appendChild(this._buildHitActionCell(e,c)),s.appendChild(t)}),i.appendChild(o),n.appendChild(i),e.appendChild(n)}_buildHitActionCell(e,t){let n=document.createElement(`td`);n.className=`py-1.5 text-right whitespace-nowrap`;let r=ru(e?.target);if(!r){let e=document.createElement(`span`);return e.className=`font-mono text-[10px] text-muted`,e.textContent=`--`,n.appendChild(e),n}let i=document.createElement(`div`);if(i.className=`inline-flex items-center gap-1 justify-end`,this.onPreviewHit){let e=document.createElement(`button`);e.type=`button`,e.className=`discover-hit-preview-btn px-2 py-0.5 rounded border border-border-subtle bg-surface hover:border-accent text-[10px] font-mono text-secondary hover:text-primary transition-colors`,e.textContent=`3D`,e.title=`Preview ${r.pdbId} in 3D viewer`,e.addEventListener(`click`,()=>this.onPreviewHit(r.pdbId,r.chain)),i.appendChild(e)}if(this.onAddHit){let e=t.has(r.pdbId),n=document.createElement(`button`);n.type=`button`,n.dataset.pdbId=r.pdbId,n.disabled=e,n.className=`discover-hit-add-btn px-2 py-0.5 rounded border border-border-subtle bg-surface hover:border-accent text-[10px] font-mono text-accent disabled:text-muted disabled:opacity-60 transition-colors`,n.textContent=e?`Added`:`+ Add`,n.title=`Add ${r.pdbId} to Compare workspace`,n.addEventListener(`click`,()=>{n.disabled=!0,n.textContent=`Added`,this.onAddHit(r.pdbId,r.chain)}),i.appendChild(n)}return n.appendChild(i),n}},cu={pdb:`PDB`,alphafold:`AlphaFold`,swissmodel:`SWISS-MODEL`,esmfold:`ESMFold`,upload:`Uploaded`},lu=`structscope:onboarding-dismissed`;function uu(){try{return localStorage.getItem(lu)===`true`}catch{return!1}}function du(){try{localStorage.setItem(lu,`true`)}catch{}}var ed=class{constructor(e){this.selectedPDBs=e.selectedPDBs||[],this.chainSelections=e.chainSelections||{},this.pdbMetadata=e.pdbMetadata||{},this.onAddPDB=e.onAddPDB,this.onAddManyPDBs=e.onAddManyPDBs,this.onUploadStructure=e.onUploadStructure,this.onPredictFromSequence=e.onPredictFromSequence,this.onRemovePDB=e.onRemovePDB,this.onChainSelection=e.onChainSelection,this.onRunAlignment=e.onRunAlignment,this.onQuickStart=e.onQuickStart,this.onPreviewIn3D=e.onPreviewIn3D||null,this.onAddHitWithChain=e.onAddHitWithChain||null,this.onSuperimposeTopHits=e.onSuperimposeTopHits||null,this.onSearchByText=e.onSearchByText||null,this.onStartStoryTour=e.onStartStoryTour||null,this.isSharedView=!!e.isSharedView,this._unsubscribeMode=L(()=>{this.element&&(this.activeShowcaseTab=I()===`explorer`?`tours`:`demos`,this._syncExperienceModeVisibility(),this._renderWorkflowGuide(),this._syncShowcaseTabsUI())}),this.element=null,this.isLoadingChains=!1,this.isUploading=!1,this.suggestTimeout=null,this.batchInputVisible=!1,this.predictInputVisible=!1,this.isPredicting=!1,this.isAligning=!1,this.maxProteins=e.maxProteins||20,this.activeShowcaseTab=I()===`explorer`?`tours`:`demos`,this.discoveryPanelVisible=!1,this.discoveryPanel=new su({onClose:()=>this.hideDiscoveryPanel(),onPreviewHit:this.onPreviewIn3D?(e,t)=>this.onPreviewIn3D(e,t):null,onAddHit:(e,t)=>this.onAddHitWithChain?this.onAddHitWithChain(e,t):this.onAddPDB?.(e),onSuperimposeTopHits:this.onSuperimposeTopHits,getSelectedPDBs:()=>this.selectedPDBs}),this.validationCache={},this._validationLoading=new Set,this.cathCache={},this._cathLoading=new Set,this.assemblyCache={},this._assemblyLoading=new Set}render(){let e=document.createElement(`div`);if(e.className=`editorial-section`,e.id=`tab-workspace-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Workspace</span>
                    <h2 class="section-title">Structures &amp; parameters</h2>
                </div>
                <span id="workspace-pdb-count-badge" class="px-2.5 py-0.5 rounded-full bg-surface-raised border border-border-subtle font-mono text-[11px] text-secondary">0 Proteins</span>
            </header>

            <div class="section-body flex flex-col gap-4">
                <div id="workspace-workflow-guide" class="flex flex-col gap-0.5 px-3.5 py-2.5 rounded-lg bg-surface-raised border border-border-subtle">
                    <!-- Dynamic step guidance populated by _renderWorkflowGuide() -->
                </div>

                <div class="flex flex-col gap-2.5">
                    <div class="flex gap-2 relative">
                        <input id="workspace-add-pdb-input" type="text" placeholder="Search by name (e.g. jellyfish, insulin, caffeine) or enter PDB / AF- ID" aria-label="Search by protein name or enter PDB ID, AF- / SM- / ESM- accession" class="flex-grow bg-surface-raised border border-border rounded-md px-3 py-1.5 text-body-sm text-primary focus:outline-none focus:border-accent font-mono" autocomplete="off"/>
                        <button id="workspace-add-pdb-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Add / Search</button>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <p class="font-body-sm text-[11px] text-muted">
                            Try <span class="text-secondary">jellyfish</span>, <span class="text-secondary">caffeine</span>, or <span class="font-mono text-secondary">4RLT · AF-P69905-F1</span>
                        </p>
                        <div id="workspace-input-mode-bar" class="flex flex-wrap items-center gap-1.5">
                            <button id="workspace-toggle-batch-add-btn" type="button" aria-expanded="${this.batchInputVisible}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-secondary hover:text-primary hover:border-border transition-colors">
                                <span class="material-symbols-outlined text-[14px]">playlist_add</span>
                                <span>Paste IDs</span>
                            </button>
                            <button id="workspace-upload-structure-btn" type="button" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-secondary hover:text-primary hover:border-border transition-colors">
                                <span class="material-symbols-outlined text-[14px]">upload_file</span>
                                <span>Upload .pdb / .cif</span>
                            </button>
                            <input id="workspace-upload-structure-input" type="file" accept=".pdb,.ent,.cif" aria-label="Upload a structure file" class="hidden"/>
                            <button id="workspace-toggle-predict-btn" type="button" aria-expanded="${this.predictInputVisible}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-secondary hover:text-primary hover:border-border transition-colors">
                                <span class="material-symbols-outlined text-[14px]">auto_awesome</span>
                                <span>Predict (ESMFold)</span>
                            </button>
                        </div>
                    </div>
                    <span id="workspace-input-feedback" role="alert" aria-live="polite" class="hidden font-body-sm text-[11px] text-warning"></span>
                    <div id="workspace-add-pdb-suggestions" class="flex flex-wrap gap-2"></div>
                    <div id="workspace-text-search-results" class="hidden flex-col gap-2 p-3 rounded-lg bg-surface-raised border border-border-subtle"></div>
                    <span id="workspace-upload-structure-feedback" role="status" aria-live="polite" class="hidden font-body-sm text-[11px] text-secondary"></span>

                    <div id="workspace-batch-add-container" class="flex flex-col gap-2 p-3 rounded-md bg-surface-raised border border-border-subtle ${this.batchInputVisible?``:`hidden`}">
                        <textarea id="workspace-batch-pdb-input" rows="3" placeholder="Paste PDB IDs or accessions, separated by commas, spaces, or new lines (e.g. 4RLT, 3UG9, AF-P69905-F1)" aria-label="Paste multiple PDB IDs or accessions" class="w-full bg-surface border border-border rounded-md px-3 py-2 text-body-sm text-primary focus:outline-none focus:border-accent font-mono uppercase"></textarea>
                        <div class="flex items-center gap-3">
                            <button id="workspace-batch-add-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Add All</button>
                            <span id="workspace-batch-add-feedback" class="font-body-sm text-[11px] text-secondary"></span>
                        </div>
                    </div>

                    <div id="workspace-predict-container" class="flex flex-col gap-2 p-3 rounded-md bg-surface-raised border border-border-subtle ${this.predictInputVisible?``:`hidden`}">
                        <textarea id="workspace-predict-sequence-input" rows="3" placeholder="Paste a raw amino-acid sequence (10-300 residues) to predict its structure via ESMFold - no existing accession needed" aria-label="Amino-acid sequence to predict a structure for" class="w-full bg-surface border border-border rounded-md px-3 py-2 text-body-sm text-primary focus:outline-none focus:border-accent font-mono uppercase"></textarea>
                        <div class="flex items-center gap-3">
                            <button id="workspace-predict-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Predict Structure</button>
                            <span id="workspace-predict-feedback" class="font-body-sm text-[11px] text-secondary"></span>
                        </div>
                    </div>

                    <div id="workspace-pdb-list-container" class="flex flex-col gap-2 mt-1">
                        <!-- Dynamic list of PDBs with chain dropdowns -->
                    </div>

                    <button id="workspace-run-btn" class="btn-primary-hard w-full py-3 mt-2 rounded-sm font-label-md text-label-md flex justify-center items-center gap-2">
                        <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: 'FILL' 1;">play_arrow</span>
                        Run Structural Alignment
                    </button>

                    <div id="workspace-discovery-panel-slot" class="${this.discoveryPanelVisible?``:`hidden`}"></div>
                </div>

                <details id="workspace-parameters-disclosure" class="group border-t border-border pt-4">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            Alignment parameters
                        </span>
                        <span id="workspace-params-summary" class="font-mono text-[11px] text-muted">Water &amp; non-ligand ions filtered</span>
                    </summary>
                    <div class="flex flex-col gap-3 pt-3 pl-5">
                        <label class="flex items-center gap-3 cursor-pointer group" title="Removes crystallographic water molecules (HOH records) before alignment and analysis, since they carry no structural signal">
                            <input id="param-remove-water" type="checkbox" checked class="rounded border-border bg-surface-raised text-accent focus:ring-2 focus:ring-accent focus:ring-offset-1"/>
                            <span class="font-body-sm text-body-sm text-secondary group-hover:text-primary transition-colors">Filter water molecules (HOH)</span>
                        </label>
                        <label class="flex items-center gap-3 cursor-pointer group" title="Drops ions and buffer molecules used in crystallization, but keeps real bound ligands intact for the Ligand tab">
                            <input id="param-remove-heteroatoms" type="checkbox" checked class="rounded border-border bg-surface-raised text-accent focus:ring-2 focus:ring-accent focus:ring-offset-1"/>
                            <span class="font-body-sm text-body-sm text-secondary group-hover:text-primary transition-colors">Exclude non-ligand heteroatoms</span>
                        </label>
                    </div>
                </details>

                <details id="workspace-qc-disclosure" class="group border-t border-border pt-4">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            Pre-alignment structure quality check (Ramachandran &amp; Clashscore)
                        </span>
                    </summary>
                    <div class="flex flex-col gap-2 pt-3 pl-5">
                        <button id="workspace-run-qc-btn" type="button" class="btn-secondary self-start px-3 py-1.5 rounded-md font-label-sm text-label-sm">Run QC on all</button>
                        <div id="workspace-qc-summary" class="hidden flex-col gap-2"></div>
                    </div>
                </details>

                <details id="workspace-screen-disclosure" class="group border-t border-border pt-4">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            Batch screen (1 reference vs. many targets)
                        </span>
                        <span class="px-2 py-0.5 rounded bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary">Standalone pairwise TM-score tool</span>
                    </summary>
                    <div class="flex flex-col gap-3 pt-3 pl-5">
                        <span class="font-body-sm text-body-sm text-secondary">Rank a batch of structures by TM-score/RMSD against one reference - a fast pairwise screen, independent of the N-way alignment above.</span>
                        <label class="flex flex-col gap-1">
                            <span class="font-label-sm text-label-sm text-secondary">Reference structure</span>
                            <select id="screen-reference-select" aria-label="Reference structure for batch screen" class="bg-surface-raised border border-border rounded-md px-3 py-1.5 text-body-sm text-primary focus:outline-none focus:border-accent font-mono"></select>
                        </label>
                        <textarea id="screen-targets-input" rows="2" placeholder="Paste target PDB IDs or accessions to screen against the reference (e.g. 4RLT, 3UG9, AF-P69905-F1)" aria-label="Target structures to screen against the reference" class="w-full bg-surface-raised border border-border rounded-md px-3 py-2 text-body-sm text-primary focus:outline-none focus:border-accent font-mono uppercase"></textarea>
                        <div class="flex items-center gap-3">
                            <button id="screen-run-btn" type="button" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Run Screen</button>
                            <span id="screen-feedback" class="font-body-sm text-[11px] text-secondary"></span>
                        </div>
                        <div id="screen-results"></div>
                    </div>
                </details>
            </div>
        `,this.element=e,this.setupEventListeners(),this.refreshPDBList(),this._syncExperienceModeVisibility(),this.isUploading){let e=this.element.querySelector(`#workspace-upload-structure-btn`);e&&(e.disabled=!0)}if(this.isPredicting){let e=this.element.querySelector(`#workspace-predict-btn`);e&&(e.disabled=!0)}return this.isAligning&&this.setAligning(!0),this.discoveryPanelVisible&&this.element.querySelector(`#workspace-discovery-panel-slot`).appendChild(this.discoveryPanel.render()),e}setMaxProteins(e){typeof e==`number`&&e>0&&(this.maxProteins=e)}setupEventListeners(){let e=this.element.querySelector(`#workspace-add-pdb-btn`),t=this.element.querySelector(`#workspace-add-pdb-input`),n=this.element.querySelector(`#workspace-run-btn`),r=this.element.querySelector(`#workspace-add-pdb-suggestions`),i=e=>{r.innerHTML=``,(e&&e.length>0?e.slice(0,4):[]).forEach(e=>{let n=document.createElement(`button`);n.type=`button`,n.className=`px-2 py-0.5 rounded-md bg-surface-raised border border-border-subtle font-label-sm text-label-sm text-secondary cursor-pointer hover:text-primary hover:border-border transition-colors`,n.textContent=e,n.addEventListener(`click`,()=>{this.onAddPDB(e),t.value=``,i([])}),r.appendChild(n)})},a=this.element.querySelector(`#workspace-input-feedback`),o=this.element.querySelector(`#workspace-text-search-results`),s=e=>{a&&(a.textContent=e||``,a.classList.toggle(`hidden`,!e))},c=()=>{o&&(o.classList.add(`hidden`),o.classList.remove(`flex`),o.innerHTML=``)},l=async e=>{if(!this.onSearchByText||!o)s(`"${e}" is not a recognized PDB/AlphaFold ID. Enter a 4-character PDB code (e.g. 4RLT) or AF-P69905-F1.`);else{s(``),o.classList.remove(`hidden`),o.classList.add(`flex`),o.innerHTML=`<span class="font-body-sm text-[11px] text-secondary">Searching proteins matching "${j(e)}"…</span>`;try{let n=(await this.onSearchByText(e))?.results||[];if(n.length===0){o.innerHTML=`<span class="font-body-sm text-[11px] text-secondary">No proteins found for "${j(e)}". Try "insulin", "jellyfish", "hemoglobin", or a 4-character PDB ID.</span>`;return}o.innerHTML=`
                    <div class="flex items-center justify-between">
                        <span class="font-label-sm text-[10px] uppercase tracking-wider text-accent font-semibold">Matches for "${j(e)}" — click to add &amp; view in 3D</span>
                        <button type="button" id="close-text-search-btn" class="text-secondary hover:text-primary text-[11px]">Close</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        ${n.map(e=>`
                            <button type="button" data-search-pdb="${j(e.pdb_id)}" class="text-search-hit-btn text-left p-2.5 rounded-md bg-surface border border-border-subtle hover:border-accent transition-colors flex flex-col gap-1">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="font-label-sm text-label-sm font-semibold text-primary line-clamp-1">${j(e.title)}</span>
                                    <span class="px-1.5 py-0.5 rounded bg-accent-muted text-accent font-mono text-[10px] shrink-0">${j(e.pdb_id)}</span>
                                </div>
                                ${e.simple_summary?`<span class="font-body-sm text-[11px] text-secondary line-clamp-2">${j(e.simple_summary)}</span>`:``}
                                <span class="font-mono text-[10px] text-muted truncate">${j([e.organism,e.resolution].filter(e=>e&&e!==`N/A`).join(` · `)||e.category||`PDB`)}</span>
                            </button>
                        `).join(``)}
                    </div>
                `,o.querySelector(`#close-text-search-btn`)?.addEventListener(`click`,c),o.querySelectorAll(`.text-search-hit-btn`).forEach(e=>{e.addEventListener(`click`,()=>{let n=e.dataset.searchPdb;n&&(this.onAddPDB(n),t.value=``,i([]),c())})})}catch(e){o.innerHTML=`<span class="font-body-sm text-[11px] text-error">${j(e.message||`Search failed.`)}</span>`}}},u=()=>{let e=t.value.trim();if(!e){s(`Type a protein name (like "jellyfish" or "insulin") or a 4-character PDB code first.`);return}let n=e.toUpperCase();m(n)?(s(``),c(),this.onAddPDB(n),t.value=``,i([])):e.length>=2&&this.onSearchByText?l(e):s(`"${e}" isn't a valid PDB ID or accession (try 4RLT or AF-P69905-F1).`)};t.addEventListener(`input`,()=>{clearTimeout(this.suggestTimeout),s(``),c();let e=t.value.trim();e.length<1?i([]):this.suggestTimeout=setTimeout(()=>{y(e).then(n=>{t.value.trim()===e&&i(n.suggestions)}).catch(e=>{console.error(`Autocomplete suggestions failed:`,e)})},300)}),e.addEventListener(`click`,u),t.addEventListener(`keypress`,e=>{e.key===`Enter`&&u()}),n.addEventListener(`click`,()=>{this.selectedPDBs.length<2||this.onRunAlignment()}),this.element.querySelector(`#workspace-run-qc-btn`).addEventListener(`click`,()=>{this.runQcOnAll()});let d=this.element.querySelector(`#workspace-toggle-batch-add-btn`),f=this.element.querySelector(`#workspace-batch-add-container`),p=this.element.querySelector(`#workspace-batch-pdb-input`),h=this.element.querySelector(`#workspace-batch-add-btn`),g=this.element.querySelector(`#workspace-batch-add-feedback`),_=this.element.querySelector(`#workspace-toggle-predict-btn`),v=this.element.querySelector(`#workspace-predict-container`),b=this.element.querySelector(`#workspace-predict-sequence-input`),x=this.element.querySelector(`#workspace-predict-btn`),S=this.element.querySelector(`#workspace-predict-feedback`),C=()=>{f.classList.toggle(`hidden`,!this.batchInputVisible),v.classList.toggle(`hidden`,!this.predictInputVisible),d.setAttribute(`aria-expanded`,String(this.batchInputVisible)),_.setAttribute(`aria-expanded`,String(this.predictInputVisible)),d.classList.toggle(`border-accent`,this.batchInputVisible),d.classList.toggle(`text-accent`,this.batchInputVisible),_.classList.toggle(`border-accent`,this.predictInputVisible),_.classList.toggle(`text-accent`,this.predictInputVisible)};C(),d.addEventListener(`click`,()=>{this.batchInputVisible=!this.batchInputVisible,this.batchInputVisible&&(this.predictInputVisible=!1),C(),this.batchInputVisible&&p.focus()}),h.addEventListener(`click`,async()=>{h.disabled=!0;try{let e=p.value.split(/[\s,]+/).map(e=>e.trim().toUpperCase()).filter(Boolean),t=[],n=[],r=0,i=new Set(this.selectedPDBs);e.forEach(e=>{m(e)?i.has(e)?r+=1:(i.add(e),t.push(e)):n.push(e)});let a=0,o=0;if(t.length>0){let e=await this.onAddManyPDBs(t);o=e?.added?e.added.length:t.length,a=e?.overCap||0}let s=[];o>0?s.push(`Added ${o}.`):t.length>0&&a===0&&s.push(`Could not fetch structure metadata — check the ID(s) or connection.`),r>0&&s.push(`Skipped ${r} already in the workspace.`),n.length>0&&s.push(`Couldn't recognize: ${n.join(`, `)}.`),a>0&&s.push(`Skipped ${a} — workspace limit is ${this.maxProteins} structures.`),s.length===0&&s.push(`Nothing to add — paste at least one ID.`),g.innerText=s.join(` `),o>0&&(p.value=``)}finally{h.disabled=!1}});let w=this.element.querySelector(`#workspace-upload-structure-btn`),T=this.element.querySelector(`#workspace-upload-structure-input`),E=this.element.querySelector(`#workspace-upload-structure-feedback`);w.addEventListener(`click`,()=>T.click()),T.addEventListener(`change`,async()=>{let e=T.files?.[0];if(T.value=``,e){this.isUploading=!0,w.disabled=!0,E.classList.remove(`hidden`),E.innerText=`Uploading ${e.name}...`;try{await this.onUploadStructure(e),E.innerText=`Added ${e.name}.`}catch(t){E.innerText=t.message||`Upload of ${e.name} failed.`}finally{this.isUploading=!1,w.disabled=!1}}}),this.element.querySelector(`#screen-reference-select`)?.addEventListener(`change`,()=>{let e=this.element?.querySelector(`#screen-results`);e&&(e.innerHTML=``)}),this.element.querySelector(`#screen-run-btn`).addEventListener(`click`,()=>{this.runScreen()});let D=this.element.querySelector(`#param-remove-water`),ee=this.element.querySelector(`#param-remove-heteroatoms`);D?.addEventListener(`change`,()=>this._updateParamsSummary()),ee?.addEventListener(`change`,()=>this._updateParamsSummary()),_.addEventListener(`click`,()=>{this.predictInputVisible=!this.predictInputVisible,this.predictInputVisible&&(this.batchInputVisible=!1),C(),this.predictInputVisible&&b.focus()}),x.addEventListener(`click`,async()=>{let e=b.value.trim().split(/\r?\n/).filter(e=>!e.trim().startsWith(`>`)).join(``).trim().toUpperCase().replace(/[^A-Z]/g,e=>/\s/.test(e)?``:e);if(e.length<10||e.length>300||!/^[A-Z]+$/.test(e))S.innerText=e.length>300?`Sequence has ${e.length} residues — ESMFold limit is 300 residues.`:`Enter 10–300 standard amino-acid letters (FASTA headers skipped automatically).`;else{this.isPredicting=!0,x.disabled=!0,S.innerText=`Predicting structure for ${e.length} residues (this can take up to a minute)…`;try{await this.onPredictFromSequence(e),S.innerText=`Structure predicted for ${e.length} residues.`,b.value=``}catch(e){S.innerText=e.message||`Structure prediction failed.`}finally{this.isPredicting=!1,x.disabled=!1}}})}_updateParamsSummary(){let e=this.element?.querySelector(`#workspace-params-summary`);if(!e)return;let{removeWater:t,removeHeteroatoms:n}=this.getParameters();e.textContent=t&&n?`Water & non-ligand ions filtered`:t?`Water filtered · ions kept`:n?`Water kept · non-ligand ions filtered`:`No pre-alignment filtering`}_syncExperienceModeVisibility(){if(!this.element)return;let e=I()===`explorer`,t=e||this.selectedPDBs.length===0,n=this.element.querySelector(`#workspace-parameters-disclosure`);n&&n.classList.toggle(`hidden`,e||this.selectedPDBs.length<2),[`#workspace-qc-disclosure`,`#workspace-screen-disclosure`].forEach(e=>{let n=this.element.querySelector(e);n&&n.classList.toggle(`hidden`,t)})}_syncShowcaseTabsUI(){if(!this.element)return;let e=this.element.querySelector(`#workspace-quick-start`),t=this.element.querySelector(`#workspace-story-tours`),n=this.element.querySelector(`#showcase-tab-demos`),r=this.element.querySelector(`#showcase-tab-tours`),i=this.activeShowcaseTab===`tours`;e&&e.classList.toggle(`hidden`,i),t&&t.classList.toggle(`hidden`,!i);let a=[`bg-accent-muted`,`text-accent`,`border-accent/40`],o=[`text-secondary`,`hover:text-primary`,`border-transparent`];n&&(n.setAttribute(`aria-selected`,String(!i)),a.forEach(e=>n.classList.toggle(e,!i)),o.forEach(e=>n.classList.toggle(e,i))),r&&(r.setAttribute(`aria-selected`,String(i)),a.forEach(e=>r.classList.toggle(e,i)),o.forEach(e=>r.classList.toggle(e,!i)))}_renderWorkflowGuide(){let e=this.element?.querySelector(`#workspace-workflow-guide`);if(!e)return;let t=I()===`explorer`,n=this.selectedPDBs.length,r,i,a,o=`bg-surface border border-border-subtle text-secondary`;n===0?(r=t?`Explorer Mode`:`Step 1 of 2`,i=t?`Pick a Molecular Machine to Explore!`:`Add Protein Structures`,a=t?`Type any real-world topic above (like "glowing jellyfish", "caffeine", or "spider silk"), or launch an Interactive 3D Story Tour below!`:`Search by plain-English protein name, enter a PDB/AlphaFold ID (e.g. 4RLT, AF-P69905-F1), upload a .pdb/.cif file, or pick a curated demo below.`):n===1?(r=`Single-Structure Mode`,i=`1 Structure Loaded (${this.selectedPDBs[0]})`,a=t?`Spin and click any part of your 3D protein on the right to see what each brick does and test mutations — or click "What is this?" below!`:`Inspect it directly in 3D & the Ligands tab, click 'What is this?' to decode its function via Foldseek, or add 1 more structure to run 3D Alignment.`):(r=`Step 2 of 2`,i=`Ready to Align (${n} Structures)`,a=`Click 'View 3D' on any card to preview it individually, or click 'Run Structural Alignment' below to superimpose all structures together.`,o=`bg-accent-muted border border-accent/30 text-accent`),e.innerHTML=`
            <div class="flex items-center gap-2 flex-wrap">
                <span data-field="badge" class="px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider ${o}"></span>
                <span data-field="title" class="font-label-md text-label-md text-primary"></span>
            </div>
            <p data-field="subtitle" class="font-body-sm text-[12px] text-secondary leading-relaxed"></p>
        `,e.querySelector(`[data-field="badge"]`).textContent=r,e.querySelector(`[data-field="title"]`).textContent=i,e.querySelector(`[data-field="subtitle"]`).textContent=a}updateState(e,t,n){this.selectedPDBs=e,this.chainSelections=t,this.pdbMetadata=n,this.discoveryPanelVisible&&!this.selectedPDBs.includes(this.discoveryPanel.pdbId)&&this.hideDiscoveryPanel(),this.refreshPDBList()}setLoadingChains(e){this.isLoadingChains=e,this.refreshPDBList();let t=this.element?.querySelector(`#workspace-run-btn`);t&&(t.disabled=e)}showDiscoveryPanel(e){this.discoveryPanelVisible=!0;let t=this.element.querySelector(`#workspace-discovery-panel-slot`);t.classList.remove(`hidden`),t.innerHTML=``,t.appendChild(this.discoveryPanel.render()),this.discoveryPanel.runFor(e),t.scrollIntoView?.({behavior:`smooth`,block:`nearest`}),t.querySelector(`#discovery-panel-close-btn`)?.focus?.()}showSavedDiscoveryResults(e){if(this.discoveryPanelVisible=!0,!this.element)return;let t=this.element.querySelector(`#workspace-discovery-panel-slot`);t.classList.remove(`hidden`),t.innerHTML=``,t.appendChild(this.discoveryPanel.render()),this.discoveryPanel.loadSavedResults(e)}hideDiscoveryPanel(){this.discoveryPanelVisible=!1;let e=this.element?.querySelector(`#workspace-discovery-panel-slot`);e&&(e.classList.add(`hidden`),e.innerHTML=``)}_renderStoryToursSection(e){let t=e.querySelector(`#workspace-story-tours`);t&&uc.forEach(e=>{let n=document.createElement(`button`);n.type=`button`,n.className=`story-tour-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1 shadow-sm`,n.innerHTML=`
                <div class="flex items-center justify-between w-full">
                    <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                        <span class="material-symbols-outlined text-[18px] text-accent">${j(e.icon)}</span>
                        ${j(e.title)}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent">${j(e.tag)}</span>
                </div>
                <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${j(e.summary)}</span>
                <span class="font-mono text-[10px] text-muted mt-0.5">PDB ${j(e.pdbId)} &middot; ${e.chapters.length} Guided Chapters</span>
            `,n.addEventListener(`click`,()=>{this.onStartStoryTour?this.onStartStoryTour(e):this.onAddPDB?.(e.pdbId)}),t.appendChild(n)})}refreshPDBList(){if(!this.element)return;this._renderWorkflowGuide(),this._syncExperienceModeVisibility();let e=this.element.querySelector(`#workspace-pdb-count-badge`);e.innerText=`${this.selectedPDBs.length} Protein${this.selectedPDBs.length===1?``:`s`}`,this.discoveryPanel.syncWorkspaceSelection?.();let t=this.element.querySelector(`#workspace-run-btn`);t&&t.classList.toggle(`hidden`,this.selectedPDBs.length<2);let n=this.element.querySelector(`#workspace-qc-summary`),r=this.selectedPDBs.join(`,`);n&&this._lastQcStructuresKey!==r&&(this._lastQcStructuresKey=r,n.innerHTML=``,n.classList.add(`hidden`),n.classList.remove(`flex`));let i=this.element.querySelector(`#screen-reference-select`);if(i){let e=i.value;i.innerHTML=this.selectedPDBs.map(e=>`<option value="${j(e)}">${j(e)}</option>`).join(``),this.selectedPDBs.includes(e)&&(i.value=e)}let a=this.element.querySelector(`#workspace-pdb-list-container`);this.isLoadingChains?a.innerHTML=`
                <div class="flex items-center justify-center py-4 gap-2 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Loading structure chains...
                </div>
            `:(a.innerHTML=``,this.selectedPDBs.length===0?this._renderEmptyShowcase(a):this.selectedPDBs.forEach(e=>this._renderPDBCard(e,a)))}_renderEmptyShowcase(e){if(e.innerHTML=`
                <div id="workspace-showcase-section" class="flex flex-col gap-3 py-2 w-full">
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                        <div class="flex flex-col gap-0.5 text-left">
                            <span class="font-headline-sm text-headline-sm font-semibold text-primary flex items-center gap-1.5">
                                <span class="material-symbols-outlined text-[18px] text-accent">explore</span>
                                Explore Showcase
                            </span>
                            <span class="font-body-sm text-[11px] text-muted">Add a structure to analyze it on its own, or 2+ to align them — or pick a showcase:</span>
                        </div>
                        <div class="inline-flex items-center p-0.5 rounded-md bg-surface-raised border border-border-subtle gap-0.5" role="tablist" aria-label="Showcase views">
                            <button type="button" id="showcase-tab-demos" role="tab" aria-selected="true" class="px-2.5 py-1 rounded text-[11px] font-label-sm border transition-colors inline-flex items-center gap-1">
                                <span class="material-symbols-outlined text-[13px]">compare</span>
                                Compare Demos (${lc.length})
                            </button>
                            <button type="button" id="showcase-tab-tours" role="tab" aria-selected="false" class="px-2.5 py-1 rounded text-[11px] font-label-sm border transition-colors inline-flex items-center gap-1">
                                <span class="material-symbols-outlined text-[13px]">auto_stories</span>
                                3D Story Tours (${uc.length})
                            </button>
                        </div>
                    </div>
                    <div id="workspace-quick-start" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left"></div>
                    <div id="workspace-story-tours" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left"></div>
                </div>
            `,e.querySelector(`#showcase-tab-demos`)?.addEventListener(`click`,()=>{this.activeShowcaseTab=`demos`,this._syncShowcaseTabsUI()}),e.querySelector(`#showcase-tab-tours`)?.addEventListener(`click`,()=>{this.activeShowcaseTab=`tours`,this._syncShowcaseTabsUI()}),this._renderStoryToursSection(e),this._syncShowcaseTabsUI(),!this.isSharedView&&!uu()){let t=document.createElement(`div`);t.id=`workspace-onboarding-hint`,t.className=`flex items-start justify-between gap-3 bg-surface-raised border border-border-subtle rounded-md px-4 py-3 mt-1 max-w-md mx-auto text-left`;let n=document.createElement(`span`);n.className=`font-body-sm text-body-sm text-secondary`,n.textContent=`Three ways to add a structure: type a PDB ID or accession above, upload a file, or paste a batch of IDs - pick whichever fits what you already have.`;let r=document.createElement(`button`);r.id=`workspace-onboarding-dismiss-btn`,r.type=`button`,r.className=`text-secondary hover:text-primary shrink-0`,r.setAttribute(`aria-label`,`Dismiss`),r.innerHTML=`<span class="material-symbols-outlined text-[16px]">close</span>`,r.addEventListener(`click`,()=>{du(),t.remove()}),t.appendChild(n),t.appendChild(r),e.insertBefore(t,e.firstChild)}let t=e.querySelector(`#workspace-quick-start`);t&&this.onQuickStart&&lc.forEach(e=>{let n=document.createElement(`button`);n.type=`button`,n.className=`quick-start-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1.5 shadow-sm`,n.innerHTML=`
                        <div class="flex items-center justify-between w-full">
                            <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                                <span class="material-symbols-outlined text-[18px] text-accent">${e.icon||`science`}</span>
                                ${e.label}
                            </span>
                            <span class="px-2 py-0.5 rounded text-[10px] font-mono tracking-wide bg-surface-raised border border-border-subtle text-secondary">${e.tag||`Demo`}</span>
                        </div>
                        <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${e.description||``}</span>
                        <span class="font-mono text-[11px] text-muted mt-1 flex items-center gap-1">
                            <span class="material-symbols-outlined text-[13px]">dataset</span>
                            ${e.pdbIds.join(` + `)}
                        </span>
                    `,n.addEventListener(`click`,()=>this.onQuickStart(e.pdbIds)),t.appendChild(n)})}async runScreen(){let e=this.element.querySelector(`#workspace-qc-summary`),t=this.selectedPDBs.join(`,`);e&&this._lastQcStructuresKey!==t&&(this._lastQcStructuresKey=t,e.innerHTML=``,e.classList.add(`hidden`),e.classList.remove(`flex`));let n=this.element.querySelector(`#screen-reference-select`),r=this.element.querySelector(`#screen-targets-input`),i=this.element.querySelector(`#screen-run-btn`),a=this.element.querySelector(`#screen-feedback`),o=this.element.querySelector(`#screen-results`),s=n.value,c=r.value.split(/[\s,]+/).map(e=>e.trim().toUpperCase()).filter(Boolean),l=[...new Set(c.filter(e=>m(e)))],u=l.filter(e=>e!==s),d=c.filter(e=>!m(e));if(!s)a.innerText=`Add a structure to the workspace to use as a reference first.`;else if(u.length===0)a.innerText=l.includes(s)?`Target list matches only the reference structure — add a different structure to compare.`:d.length>0?`Couldn't recognize: ${d.join(`, `)}.`:`Paste at least one target PDB ID or accession.`;else{i.disabled=!0,o.innerHTML=``,a.innerText=`Screening ${u.length} structure(s) against ${s}...`;try{let e=await S(s,u);a.innerText=d.length>0?`Couldn't recognize: ${d.join(`, `)}.`:``,this.renderScreenResults(o,e)}catch(e){a.innerText=e.message||`Structure screen failed.`}finally{i.disabled=!1}}}renderScreenResults(e,t){let n=t.results||[];e.innerHTML=`
            <div class="overflow-x-auto mt-1">
                <table class="w-full text-left border-collapse">
                    <thead class="font-label-sm text-label-sm text-secondary">
                        <tr>
                            <th class="py-2 border-b border-border font-medium">Structure</th>
                            <th class="py-2 border-b border-border font-medium text-right">TM-score</th>
                            <th class="py-2 border-b border-border font-medium text-right">RMSD (Å)</th>
                        </tr>
                    </thead>
                    <tbody class="font-body-sm text-body-sm text-primary divide-y divide-border-subtle">
                        ${n.length>0?n.map(e=>`
            <tr>
                <td class="py-1.5 font-mono">${j(e.pdb_id)}</td>
                <td class="py-1.5 text-right font-mono">${e.tm_score==null?`—`:e.tm_score.toFixed(3)}</td>
                <td class="py-1.5 text-right font-mono">${e.rmsd==null?`—`:e.rmsd.toFixed(2)}</td>
            </tr>
        `).join(``):`<tr><td colspan="3" class="py-3 text-center text-secondary">No comparable targets returned.</td></tr>`}
                    </tbody>
                </table>
            </div>
        `}_chainsOptionsHTML(e,t){return t?.chains?.length?t.chains.map(t=>{let n=j(t.id);return`<option value="${n}" ${this.chainSelections[e]===t.id?`selected`:``}>Chain ${n} (${j(t.residue_count)} residues)</option>`}).join(``):`<option value="A">Chain A</option>`}_citationLinkHTML(e){if(!e?.citation?.pubmed_id&&!e?.citation?.doi)return``;let t=e.citation,n=t.pubmed_id?`https://pubmed.ncbi.nlm.nih.gov/${t.pubmed_id}/`:`https://doi.org/${t.doi}`,r=t.pubmed_id?`PubMed`:`DOI`;return`<a href="${j(n)}" target="_blank" rel="noopener noreferrer" class="pdb-citation-link font-body-sm text-[11px] text-accent hover:underline pl-0.5" title="${j(t.title||``)}">View publication (${r})</a>`}_collectMetaParts(e){if(!e)return[];let t=[e.method,e.resolution,e.organism].filter(e=>e&&e!==`N/A`).map(e=>j(e));return e.source===`upload`&&e.original_filename&&t.push(j(e.original_filename)),e.total_atoms&&t.push(`${Number(e.total_atoms).toLocaleString(`en-US`)} atoms`),e.format===`cif`&&e.source===`pdb`&&t.push(`mmCIF`),t}_buildTechnicalDetailsHTML(e,t){let n=(t?.chains||[]).filter(e=>e.gaps?.length>0),r=n.reduce((e,t)=>e+t.gaps.length,0),i=n.flatMap(e=>e.gaps.map(t=>`Chain ${e.id}: residues ${t.after+1}-${t.before-1} missing`)).join(`; `),a=r===1?`region`:`regions`,o=t?.file_size_mb?`${t.file_size_mb.toFixed(1)} MB`:`25k+ atoms`,s=[t?.is_large_structure?`<span class="pdb-large-badge font-body-sm text-[11px] text-warning" title="Large macromolecular assembly - 3D viewer automatically uses fast trace/VDW surface optimizations.">Large complex (${o})</span>`:``,t?.is_nmr?`<span class="pdb-nmr-badge font-body-sm text-[11px] text-tertiary" title="Showing model 1 of ${t.num_models} - other conformers in this NMR ensemble aren't analyzed.">NMR · ${t.num_models} models (model 1 shown)</span>`:``,r>0?`<span class="pdb-gaps-badge font-body-sm text-[11px] text-tertiary" title="${j(i)}">${r} disordered ${a}</span>`:``,t?.source===`pdb`?`<span id="validation-badge-${e}" class="pdb-validation-badge font-body-sm text-[11px] text-tertiary" title="From wwPDB's own validation pipeline. Archive percentile is how this structure's clashscore/Ramachandran-outlier rate compares to every other validated entry in the archive - higher is better.">${this._validationBadgeContent(e)}</span>`:``,t?.source===`pdb`?`<span id="cath-badge-${e}" class="pdb-cath-badge font-body-sm text-[11px] text-tertiary">${this._cathBadgeContent(e)}</span>`:``,t?.source===`pdb`?`<span id="assembly-badge-${e}" class="pdb-assembly-badge font-body-sm text-[11px] text-tertiary">${this._assemblyBadgeContent(e)}</span>`:``,this._citationLinkHTML(t)].filter(Boolean);return s.length===0?``:`
            <details class="pdb-technical-details group mt-1 pt-1.5 border-t border-border-subtle">
                <summary class="flex items-center gap-1 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden">
                    <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-90">chevron_right</span>
                    <span>Technical details &amp; validation</span>
                </summary>
                <div class="flex flex-col gap-1 pt-1.5 pl-4">
                    ${s.join(``)}
                </div>
            </details>
        `}_renderPDBCard(e,t){let n=this.pdbMetadata[e],r=document.createElement(`div`);r.className=`flex flex-col gap-1.5 p-3 rounded-md bg-surface-raised border border-border-subtle`;let i=this._chainsOptionsHTML(e,n),a=cu[n?.source]||`PDB`,o=this._collectMetaParts(n),s=this._buildTechnicalDetailsHTML(e,n),c=j(e);r.innerHTML=`
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0 flex-wrap">
                    <span class="font-headline-sm text-body-md font-bold text-primary font-mono">${c}</span>
                    <span class="px-1.5 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[10px] text-secondary uppercase source-badge">${j(a)}</span>
                    <select class="bg-surface border border-border rounded-md px-2 py-1 text-body-sm text-secondary focus:outline-none focus:border-accent font-mono chain-select" data-pdb="${c}" aria-label="Select chain for ${c}">
                        ${i}
                    </select>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" class="preview-3d-btn inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary hover:text-accent px-2 py-1 rounded-md hover:bg-surface transition-colors whitespace-nowrap" data-pdb="${c}" title="Preview ${c} individually in the 3D viewer"><span class="material-symbols-outlined text-[14px]">deployed_code</span><span>View 3D</span></button>
                    <button class="discover-structure-btn inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary hover:text-accent px-2 py-1 rounded-md hover:bg-surface transition-colors whitespace-nowrap" data-pdb="${c}" title="Identify fold & function via Foldseek"><span class="material-symbols-outlined text-[14px]">travel_explore</span><span>What is this?</span></button>
                    <button class="text-error hover:text-red-400 p-1 rounded-md hover:bg-surface transition-colors remove-pdb-btn" data-pdb="${c}" aria-label="Remove structure ${c}">
                        <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                </div>
            </div>
            ${o.length>0?`<span class="pdb-meta-line font-body-sm text-[11px] text-secondary pl-0.5">${o.join(` · `)}</span>`:``}
            ${s}
        `,r.querySelector(`.chain-select`).addEventListener(`change`,t=>{this.onChainSelection(e,t.target.value)}),r.querySelector(`.remove-pdb-btn`).addEventListener(`click`,()=>{this.onRemovePDB(e)}),r.querySelector(`.preview-3d-btn`)?.addEventListener(`click`,()=>{this.onPreviewIn3D&&this.onPreviewIn3D(e,this.chainSelections[e])}),r.querySelector(`.discover-structure-btn`).addEventListener(`click`,()=>{this.showDiscoveryPanel(e)}),t.appendChild(r),n?.source===`pdb`&&(this._loadValidation(e),this._loadCath(e),this._loadAssembly(e))}_validationBadgeContent(e){let t=this.validationCache[e];if(t===void 0)return`Checking wwPDB validation…`;if(!t)return`No wwPDB validation report available`;let n=[];return t.clashscore?.value!=null&&n.push(`Clashscore ${t.clashscore.value.toFixed(1)} (archive percentile ${Math.round(t.clashscore.percentile_archive??0)})`),t.percent_rama_outliers?.value!=null&&n.push(`Rama outliers ${t.percent_rama_outliers.value.toFixed(1)}% (archive percentile ${Math.round(t.percent_rama_outliers.percentile_archive??0)})`),n.length>0?n.join(` · `):`No wwPDB validation report available`}async _loadValidation(e){if(this.validationCache[e]!==void 0||this._validationLoading.has(e))return;this._validationLoading.add(e);try{let t=await or(e);this.validationCache[e]=t.validation}catch(t){console.error(`Failed to load wwPDB validation for`,e,t),this.validationCache[e]=null}finally{this._validationLoading.delete(e)}let t=this.element?.querySelector(`#validation-badge-${e}`);t&&(t.textContent=this._validationBadgeContent(e))}_cathBadgeContent(e){let t=this.cathCache[e];if(t===void 0)return`Checking CATH classification…`;if(!t||t.length===0)return`No CATH classification available`;let n=[...new Set(t.map(e=>e.classification))];return n.length>1?`CATH ${n[0]} (+${n.length-1} more)`:`CATH ${n[0]}`}async _loadCath(e){if(this.cathCache[e]!==void 0||this._cathLoading.has(e))return;this._cathLoading.add(e);try{let t=await ti(e);this.cathCache[e]=t.domains}catch(t){console.error(`Failed to load CATH classification for`,e,t),this.cathCache[e]=null}finally{this._cathLoading.delete(e)}let t=this.element?.querySelector(`#cath-badge-${e}`);t&&(t.textContent=this._cathBadgeContent(e))}_assemblyBadgeContent(e){let t=this.assemblyCache[e];return t===void 0?`Checking assembly state…`:t?.oligomeric_details?t.oligomeric_details.charAt(0).toUpperCase()+t.oligomeric_details.slice(1):`No assembly state available`}async _loadAssembly(e){if(this.assemblyCache[e]!==void 0||this._assemblyLoading.has(e))return;this._assemblyLoading.add(e);try{let t=await ni(e);this.assemblyCache[e]=t.assembly}catch(t){console.error(`Failed to load assembly info for`,e,t),this.assemblyCache[e]=null}finally{this._assemblyLoading.delete(e)}let t=this.element?.querySelector(`#assembly-badge-${e}`);t&&(t.textContent=this._assemblyBadgeContent(e))}async runQcOnAll(){if(!this.element||this.selectedPDBs.length===0)return;let e=this.element.querySelector(`#workspace-run-qc-btn`),t=this.element.querySelector(`#workspace-qc-summary`);e.disabled=!0,t.classList.remove(`hidden`),t.classList.add(`flex`),t.innerHTML=`<div class="font-body-sm text-[11px] text-secondary"><span class="animate-spin material-symbols-outlined text-[14px]">sync</span> Running QC on ${this.selectedPDBs.length} structure(s)…</div>`;let n=await Promise.all(this.selectedPDBs.map(async e=>{try{let t=await sr(e),n=await ei(e).catch(()=>null);return{...t,self_clash:n?.clashes??null}}catch(t){return console.error(`QC failed for`,e,t),{pdb_id:e,error:!0}}}));e.disabled=!1,this.renderQcSummary(n)}renderQcSummary(e){let t=this.element.querySelector(`#workspace-qc-summary`);t.innerHTML=``;let n=document.createElement(`table`);n.className=`w-full text-left border-collapse`,n.innerHTML=`
            <thead class="font-label-sm text-label-sm text-secondary">
                <tr>
                    <th class="px-0 py-1.5 border-b border-border font-medium">Structure</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Favored %</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right" title="Raw count of Ramachandran-outlier residues from this sweep's own computation - a different, independent signal from the wwPDB validation badge's percentage above.">Outlier Count</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Helix %</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Clashscore</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Self Clash</th>
                </tr>
            </thead>
        `;let r=document.createElement(`tbody`);r.className=`font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle`,e.forEach(e=>{let t=document.createElement(`tr`);if(e.error){t.innerHTML=`<td class="py-1.5">${j(e.pdb_id)}</td><td class="px-3 py-1.5 text-secondary" colspan="5">QC failed for this structure.</td>`,r.appendChild(t);return}let n=e.ramachandran_stats,i=e.secondary_structure_stats,a=e.validation?.clashscore?.value,o=e.self_clash?.clashscore,s=this.pdbMetadata[e.pdb_id]?.source===`pdb`,c=document.createElement(`td`);c.className=`py-1.5`,c.textContent=e.pdb_id,t.appendChild(c),[{value:n?.favored_percent==null?`--`:n.favored_percent.toFixed(1)},{value:n?.outlier_count??`--`},{value:i?.helix_percent==null?`--`:i.helix_percent.toFixed(1)},a==null?{value:s?`--`:`N/A`,title:s?void 0:`wwPDB validation only exists for real, experimentally-solved PDB entries.`}:{value:a.toFixed(1)},{value:o==null?`--`:o.toFixed(1)}].forEach(({value:e,title:n})=>{let r=document.createElement(`td`);r.className=`px-3 py-1.5 text-right`,r.textContent=e,n&&(r.title=n),t.appendChild(r)}),r.appendChild(t)}),n.appendChild(r);let i=document.createElement(`div`);i.className=`overflow-x-auto`,i.appendChild(n),t.appendChild(i)}getParameters(){return{removeWater:this.element.querySelector(`#param-remove-water`).checked,removeHeteroatoms:this.element.querySelector(`#param-remove-heteroatoms`).checked}}setAligning(e){this.isAligning=!!e;let t=this.element?.querySelector(`#workspace-run-btn`);t&&(e?(t.disabled=!0,t.innerHTML=`
                <span class="animate-spin material-symbols-outlined text-[16px]">sync</span>
                Aligning Pipeline...
            `):(t.disabled=!1,t.innerHTML=`
                <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: 'FILL' 1;">play_arrow</span>
                Run Structural Alignment
            `))}};function Z(e,t,n=`text-primary`){let r=document.createElement(`div`);r.className=`p-2 rounded bg-surface-raised border border-border-subtle flex flex-col gap-0.5`;let i=document.createElement(`span`);i.className=`font-mono text-[10px] text-muted uppercase`,i.textContent=e;let a=document.createElement(`span`);return a.className=`font-mono text-[12px] font-semibold ${n}`,a.textContent=String(t),r.appendChild(i),r.appendChild(a),r}function Q(e,t=`neutral`){let n=document.createElement(`span`),r={success:`bg-success/15 text-success border-success/30`,warning:`bg-warning/15 text-warning border-warning/30`,error:`bg-error/15 text-error border-error/30`,accent:`bg-accent-muted text-accent border-accent/30`,neutral:`bg-surface-raised text-secondary border-border-subtle`};return n.className=`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${r[t]||r.neutral}`,n.textContent=e,n}function td(e,t){let n=t?.studies||[];if(n.length===0)return;let r=document.createElement(`div`);r.className=`flex flex-col gap-1.5 pt-2 border-t border-border-subtle`;let i=document.createElement(`span`);i.className=`font-label-sm text-[10px] text-secondary uppercase tracking-wider`;let a=t.total_count||n.length;i.textContent=`ClinicalTrials.gov Studies (${n.length} of ${a.toLocaleString(`en-US`)})`,r.appendChild(i),n.forEach(e=>{let t=document.createElement(`div`);t.className=`p-2 rounded bg-surface-raised border border-border-subtle flex flex-col gap-1`;let n=document.createElement(`div`);n.className=`flex flex-wrap items-center justify-between gap-2`;let i=document.createElement(`a`);i.href=e.url,i.target=`_blank`,i.rel=`noopener noreferrer`,i.className=`font-mono text-[11px] font-semibold text-accent hover:underline`,i.textContent=e.nct_id,n.appendChild(i);let a=document.createElement(`div`);a.className=`flex flex-wrap items-center gap-1`;let o=(e.phases||[]).join(`, `);o&&a.appendChild(Q(o,`neutral`));let s=String(e.status||``).toLowerCase().includes(`recruiting`);a.appendChild(Q(e.status||`Unknown`,s?`success`:`neutral`)),n.appendChild(a),t.appendChild(n);let c=document.createElement(`span`);if(c.className=`font-body-sm text-[11px] text-primary leading-snug`,c.textContent=e.title,t.appendChild(c),e.conditions?.length){let n=document.createElement(`span`);n.className=`font-body-sm text-[10px] text-secondary`,n.textContent=`Conditions: ${e.conditions.join(` · `)}`,t.appendChild(n)}r.appendChild(t)}),e.appendChild(r)}function nd(e){let t=document.createElement(`div`);t.className=e.has_boxed_warning?`p-2.5 rounded-md bg-error/10 border border-error/35 flex flex-col gap-1.5`:`p-2.5 rounded-md bg-surface-raised border border-border-subtle flex flex-col gap-1.5`;let n=document.createElement(`div`);n.className=`flex flex-wrap items-center justify-between gap-2`;let r=document.createElement(`span`);r.className=`font-label-sm text-[11px] font-semibold text-primary`;let i=e.brand_names?.length?` (${e.brand_names.join(`, `)})`:``;if(r.textContent=`openFDA Label: ${e.query_name||`Approved Drug`}${i}`,n.appendChild(r),n.appendChild(e.has_boxed_warning?Q(`FDA Boxed Warning`,`error`):Q(`FDA Label Indexed`,`success`)),t.appendChild(n),e.pharmacologic_class?.length){let n=document.createElement(`span`);n.className=`font-mono text-[10px] text-secondary`,n.textContent=e.pharmacologic_class.join(` · `),t.appendChild(n)}if(e.has_boxed_warning&&e.boxed_warning_summary){let n=document.createElement(`p`);n.className=`font-body-sm text-[11px] text-error leading-snug`,n.textContent=e.boxed_warning_summary,t.appendChild(n)}if(e.indications_summary){let n=document.createElement(`p`);n.className=`font-body-sm text-[11px] text-secondary leading-snug`,n.textContent=e.indications_summary,t.appendChild(n)}return t}function rd(e,t,{chain:n,onHighlightResidues:r,onColorAllVariants:i}={}){if(e.innerHTML=``,!t?.accession){let t=document.createElement(`span`);t.className=`font-body-sm text-secondary`,t.textContent=`No UniProt accession resolved for whole-protein clinical variant mapping.`,e.appendChild(t);return}let a=t.summary||{};if(!a.total_variants){let n=document.createElement(`span`);n.className=`font-body-sm text-secondary`,n.textContent=`No documented human variation records found for UniProt ${t.accession}.`,e.appendChild(n);return}let o=document.createElement(`div`);o.className=`grid grid-cols-2 sm:grid-cols-4 gap-2`,o.appendChild(Z(`Total Variants`,a.total_variants)),o.appendChild(Z(`Pathogenic Sites`,a.pathogenic_residues||0,`text-error`)),o.appendChild(Z(`Uncertain (VUS)`,a.vus_residues||0,`text-warning`)),o.appendChild(Z(`Benign Sites`,a.benign_residues||0,`text-success`)),e.appendChild(o);let s=document.createElement(`div`);if(s.className=`flex flex-wrap items-center gap-2 pt-1`,i){let e=document.createElement(`button`);e.type=`button`,e.id=`variant-color-3d-btn`,e.className=`btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm`,e.textContent=`Color All Variants in 3D`,e.addEventListener(`click`,()=>i(`clinical-variants`)),s.appendChild(e)}let c=t.highlight_tiers?.pathogenic||[],l=t.chain||n;if(r&&l&&c.length>0){let e=document.createElement(`button`);e.type=`button`,e.id=`variant-highlight-pathogenic-btn`,e.className=`px-3 py-1 rounded-md border border-error/40 bg-error/10 text-error hover:bg-error/20 font-label-sm text-label-sm transition-colors`,e.textContent=`Highlight ${c.length} Pathogenic Hotspot${c.length===1?``:`s`}`,e.addEventListener(`click`,()=>r({[l]:c})),s.appendChild(e)}s.childNodes.length>0&&e.appendChild(s),id(e,a.top_diseases),ad(e,t.per_residue,l,r)}function id(e,t){if(!t?.length)return;let n=document.createElement(`div`);n.className=`flex flex-wrap items-center gap-1.5 pt-1`;let r=document.createElement(`span`);r.className=`font-mono text-[10px] text-muted uppercase mr-1`,r.textContent=`Top Associated Conditions:`,n.appendChild(r),t.slice(0,6).forEach(e=>{n.appendChild(Q(`${e.name} (${e.count})`,`neutral`))}),e.appendChild(n)}function ad(e,t,n,r){let i=Object.entries(t||{}).filter(([,e])=>e?.tier===`pathogenic`).sort((e,t)=>t[1].pathogenic_count-e[1].pathogenic_count||Number(e[0])-Number(t[0])).slice(0,14);if(i.length===0)return;let a=document.createElement(`div`);a.className=`flex flex-col gap-1.5 pt-1`;let o=document.createElement(`span`);o.className=`font-mono text-[10px] text-muted uppercase`,o.textContent=`Pathogenic Hotspot Residues (click to zoom in 3D):`,a.appendChild(o);let s=document.createElement(`div`);s.className=`flex flex-wrap gap-1.5`,i.forEach(([e,t])=>{let i=Number.parseInt(e,10),a=t.top_variants?.[0],o=document.createElement(`button`);o.type=`button`,o.className=`variant-hotspot-chip px-2 py-0.5 rounded border border-error/35 bg-surface-raised hover:border-error font-mono text-[10px] text-primary transition-colors`,o.textContent=a?`Res ${i} (${a.label})`:`Res ${i}`,a?.diseases?.length&&(o.title=a.diseases.join(`; `)),r&&n&&Number.isFinite(i)&&o.addEventListener(`click`,()=>r({[n]:[i]})),s.appendChild(o)}),a.appendChild(s),e.appendChild(a)}function od(e,t){if(e.innerHTML=``,!t?.accession){let t=document.createElement(`span`);t.className=`font-body-sm text-secondary`,t.textContent=`No human / UniProt target resolved for clinical drug discovery lookup.`,e.appendChild(t);return}let n=t.drugs||[],r=t.clinical_trials?.studies||[];if(n.length===0&&r.length===0){let n=document.createElement(`span`);n.className=`font-body-sm text-secondary`,n.textContent=`No clinical-stage drugs or registered trials found yet for ${t.gene_symbol||t.accession}.`,e.appendChild(n);return}let i=document.createElement(`div`);i.className=`grid grid-cols-3 gap-2`,i.appendChild(Z(`Target Gene`,t.gene_symbol||t.accession)),i.appendChild(Z(`Approved Drugs`,t.approved_count||0,`text-success`)),i.appendChild(Z(`Clinical Candidates`,t.total_candidates||0,`text-accent`)),e.appendChild(i),t.lead_fda_label&&e.appendChild(nd(t.lead_fda_label)),sd(e,n),td(e,t.clinical_trials)}function sd(e,t){if(!t.length)return;let n=document.createElement(`div`);n.className=`flex flex-col gap-1.5 pt-1`;let r=document.createElement(`span`);r.className=`font-label-sm text-[10px] text-secondary uppercase tracking-wider`,r.textContent=`Open Targets Clinical Candidates`,n.appendChild(r),t.slice(0,8).forEach(e=>{let t=document.createElement(`div`);t.className=`p-2 rounded bg-surface-raised border border-border-subtle flex flex-col gap-1`;let r=document.createElement(`div`);r.className=`flex flex-wrap items-center justify-between gap-2`;let i=document.createElement(`a`);i.href=e.url,i.target=`_blank`,i.rel=`noopener noreferrer`,i.className=`font-label-sm text-label-sm font-semibold text-accent hover:underline`,i.textContent=e.name,r.appendChild(i);let a=document.createElement(`div`);if(a.className=`flex items-center gap-1`,a.appendChild(Q(e.stage,e.is_approved?`success`:`accent`)),e.drug_type&&e.drug_type!==`Unknown`&&a.appendChild(Q(e.drug_type,`neutral`)),r.appendChild(a),t.appendChild(r),e.mechanisms?.length){let n=document.createElement(`span`);n.className=`font-body-sm text-[11px] text-primary`,n.textContent=e.mechanisms.join(` · `),t.appendChild(n)}if(e.indications?.length){let n=document.createElement(`span`);n.className=`font-body-sm text-[10px] text-secondary`,n.textContent=`Indications: ${e.indications.join(`, `)}`,t.appendChild(n)}n.appendChild(t)}),e.appendChild(n)}function cd(e,t){e.innerHTML=``;let n=t?.admet,r=t?.openfda_label,i=t?.clinical_trials?.studies||[];if(!n&&!r&&i.length===0)e.classList.add(`hidden`),e.classList.remove(`flex`);else if(e.classList.remove(`hidden`),e.classList.add(`flex`),n&&e.appendChild(ld(n)),r||i.length>0){let n=document.createElement(`details`);n.id=`ligand-fda-trials-disclosure`,n.open=!!r?.has_boxed_warning,n.className=`group pt-2 border-t border-border-subtle`;let a=document.createElement(`summary`);a.className=`flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden`;let o=document.createElement(`span`);o.className=`inline-flex items-center gap-1 font-label-sm text-[11px] text-secondary group-hover:text-primary uppercase tracking-wider`;let s=document.createElement(`span`);s.className=`material-symbols-outlined text-[15px] transition-transform group-open:rotate-90`,s.textContent=`chevron_right`,o.appendChild(s),o.appendChild(document.createTextNode(`FDA Drug Label & Clinical Trials`)),a.appendChild(o);let c=document.createElement(`div`);c.className=`flex items-center gap-1`,r?.has_boxed_warning?c.appendChild(Q(`Boxed Warning`,`error`)):r&&c.appendChild(Q(`FDA Approved`,`success`)),i.length>0&&c.appendChild(Q(`${t.clinical_trials.total_count||i.length} Trials`,`accent`)),a.appendChild(c),n.appendChild(a);let l=document.createElement(`div`);l.className=`flex flex-col gap-2 pt-2 pl-4`,r&&l.appendChild(nd(r)),td(l,t.clinical_trials),n.appendChild(l),e.appendChild(n)}}function ld(e){let t=document.createElement(`div`);t.id=`ligand-admet-scorecard`,t.className=`p-3 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-2.5`;let n=document.createElement(`div`);n.className=`flex flex-wrap items-center justify-between gap-2`;let r=document.createElement(`div`);r.className=`flex flex-wrap items-center gap-2`;let i=document.createElement(`span`);i.className=`font-label-sm text-[11px] font-semibold text-primary uppercase tracking-wider`,i.textContent=`ADMET & Drug-Likeness Scorecard`,r.appendChild(i);let a=document.createElement(`span`);a.className=`inline-flex flex-wrap items-center gap-1.5`,a.innerHTML=`${M(`lipinski`)}${M(`tpsa`)}${M(`bbb`)}`,r.appendChild(a),n.appendChild(r);let o=document.createElement(`div`);o.className=`flex flex-wrap items-center gap-1.5`,o.appendChild(e.lipinski_passes?Q(`Lipinski Pass (${e.lipinski_violations} viol.)`,`success`):Q(`Lipinski Fail (${e.lipinski_violations} viol.)`,`warning`)),o.appendChild(e.veber_passes?Q(`Veber Oral: Pass`,`success`):Q(`Veber Oral: Low`,`warning`));let s=e.bbb_permeability===`High`?`accent`:`neutral`;o.appendChild(Q(`BBB: ${e.bbb_permeability}`,s)),n.appendChild(o),t.appendChild(n);let c=document.createElement(`div`);return c.className=`grid grid-cols-3 sm:grid-cols-6 gap-1.5`,c.appendChild(Z(`MW (Da)`,e.molecular_weight??`--`)),c.appendChild(Z(`XLogP`,e.xlogp??`--`)),c.appendChild(Z(`TPSA (Å²)`,e.tpsa??`--`)),c.appendChild(Z(`H-Donors`,e.hbond_donors??`--`)),c.appendChild(Z(`H-Acceptors`,e.hbond_acceptors??`--`)),c.appendChild(Z(`Rot. Bonds`,e.rotatable_bonds??`--`)),t.appendChild(c),t}var ud=class{_switchToken=0;_interactionToken=0;_chemToken=0;_prankwebToken=0;lastPharmacology=null;constructor(e){this.selectedPDBs=e.selectedPDBs||[],this.currentRunId=e.currentRunId,this.onResidueSelected=e.onResidueSelected,this.onLigandSelected=e.onLigandSelected,this.onSwitchStructure=e.onSwitchStructure||null,this.onGoToWorkspace=e.onGoToWorkspace||(()=>{}),this.ligandsList=[],this.element=null,this.selectedLigandId=``,this.currentStructureIndex=0,this.pocketSimilarity=null,this.availableChains=[],this.pocketColorMode=`default`,this.lastContacts=[],this._unsubscribeMode=L(()=>{this._syncPharmacologyVisibility()})}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-ligands-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Binding Pocket</span>
                    <h2 class="section-title">Ligand inspector</h2>
                </div>
                <div class="flex gap-2">
                    <select id="ligand-structure-select" aria-label="Structure to inspect ligands for" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[140px]">
                    </select>
                    <select id="ligand-select" aria-label="Ligand to inspect" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[220px]">
                        <option value="">No Ligands Loaded</option>
                    </select>
                </div>
            </header>

            <div class="section-body flex flex-col gap-6">
                <div id="ligand-verdict-banner" class="hidden flex-col gap-1.5 p-3.5 rounded-lg bg-surface-raised border border-border-subtle"></div>

                <div id="ligand-pocket-desc" class="font-body-sm text-body-sm text-secondary leading-relaxed">
                    Superimpose 2 or more protein structures in the <button type="button" id="ligand-goto-workspace-btn" class="text-accent underline font-medium hover:opacity-80">Workspace</button> to analyze ligand binding pockets, contacts, and drug potency.
                </div>

                <div id="pocket-metrics-row" class="hidden flex-wrap items-center gap-3 p-3 rounded-lg bg-surface-raised border border-border">
                    <div class="flex flex-col">
                        <span class="font-label-sm text-[10px] text-muted uppercase font-mono">SASA Surface Area</span>
                        <span id="ligand-sasa-badge" class="font-headline-md text-headline-md text-primary font-bold font-mono">-- Å²</span>
                    </div>
                    <div class="h-8 w-px bg-border"></div>
                    <div class="flex flex-col">
                        <span class="font-label-sm text-[10px] text-muted uppercase font-mono">Est. Pocket Cavity</span>
                        <span id="ligand-volume-badge" class="font-headline-md text-headline-md text-accent font-bold font-mono" title="Estimated binding pocket volume calculated from pocket lining residue contacts">-- Å³</span>
                    </div>
                    <div class="h-8 w-px bg-border"></div>
                    <div class="flex flex-col">
                        <span class="font-label-sm text-[10px] text-muted uppercase font-mono">Hydrophobic Ratio</span>
                        <span id="ligand-hydrophobic-badge" class="font-headline-md text-headline-md text-success font-bold font-mono">-- %</span>
                    </div>
                    <div class="ml-auto flex items-center gap-2">
                        <span class="font-label-sm text-[11px] text-secondary">3D Pocket Color:</span>
                        <select id="pocket-color-mode-select" aria-label="3D pocket residue color scheme" class="bg-surface border border-border rounded-md text-body-sm text-primary py-1 px-2 focus:outline-none focus:border-accent font-mono text-[12px]">
                            <option value="default">Default Accent</option>
                            <option value="hydrophobicity">Hydrophobicity (Kyte-Doolittle)</option>
                            <option value="charge">Electrostatics / Charge</option>
                        </select>
                    </div>
                </div>

                <div id="ligand-chemistry-info" class="font-body-sm text-[11px] text-secondary hidden"></div>
                <div id="ligand-analogs-info" class="font-body-sm text-[11px] text-secondary hidden flex-wrap items-baseline gap-1.5"></div>
                <div id="ligand-bioactivity-info" class="font-body-sm text-[11px] text-secondary hidden flex-col gap-1"></div>
                <div id="ligand-pharmacology-info" class="hidden flex-col gap-2"></div>

                <div id="ligand-2d-section" class="hidden flex-col gap-2 pt-2 border-t border-border">
                    <div class="flex items-baseline justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">2D Interaction Schematic Map</span>
                        <span class="font-body-sm text-[11px] text-muted">Click any residue node to inspect in 3D</span>
                    </div>
                    <div id="ligand-2d-contact-map-container" class="w-full"></div>
                </div>

                <div id="ligand-interactions-section" class="flex flex-col gap-2">
                    <div class="flex items-baseline justify-between mt-2 pt-4 border-t border-border">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Molecular interactions</span>
                        <span id="interaction-count" class="font-label-sm text-label-sm text-secondary">0 Found</span>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse">
                            <thead class="font-label-sm text-label-sm text-secondary">
                            <tr>
                                <th class="px-0 py-2 border-b border-border font-medium">Residue</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Chain</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Resi</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Dist (Å)</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Type</th>
                            </tr>
                            </thead>
                            <tbody id="interactions-table-body" class="font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle">
                                <tr>
                                    <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                                        Select a ligand to populate interactions.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div id="pocket-similarity-section" class="hidden flex-col gap-2 mt-6 pt-4 border-t border-border">
                    <div class="flex items-baseline justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">${M(`ligandPocket`,`Binding pocket similarity`)}</span>
                        <span class="font-body-sm text-body-sm text-secondary">Jaccard index of pocket residue composition</span>
                    </div>
                    <div id="pocket-similarity-heatmap" class="w-full h-[320px]"></div>
                </div>

                <div id="candidate-pockets-section" class="hidden flex-col gap-2 mt-6 pt-4 border-t border-border">
                    <div class="flex items-baseline justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">${M(`ligandPocket`,`Candidate binding pockets`)}</span>
                        <span class="font-body-sm text-body-sm text-secondary">Heuristic - no bound ligand to analyze directly</span>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse">
                            <thead class="font-label-sm text-label-sm text-secondary">
                            <tr>
                                <th class="px-0 py-2 border-b border-border font-medium">Rank</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Lining residues</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Score</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Est. volume (&Aring;&sup3;)</th>
                            </tr>
                            </thead>
                            <tbody id="candidate-pockets-table-body" class="font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle"></tbody>
                        </table>
                    </div>
                </div>

                <div id="prankweb-container" class="hidden flex-col gap-2 pt-4 border-t border-border">
                    <div class="flex flex-wrap items-center gap-3">
                        <button id="prankweb-detect-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Detect real pockets (PrankWeb)</button>
                        <span id="prankweb-feedback" role="status" aria-live="polite" class="font-body-sm text-[11px] text-secondary"></span>
                    </div>
                    <div id="prankweb-pockets-section" class="hidden flex-col gap-2 overflow-x-auto">
                        <span class="font-body-sm text-body-sm text-secondary">Real geometric cavity detection (P2Rank) - not a heuristic, an independent computational prediction</span>
                        <table class="w-full text-left border-collapse">
                            <thead class="font-label-sm text-label-sm text-secondary">
                            <tr>
                                <th class="px-0 py-2 border-b border-border font-medium">Rank</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Lining residues</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Score</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Probability</th>
                            </tr>
                            </thead>
                            <tbody id="prankweb-pockets-table-body" class="font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle"></tbody>
                        </table>
                    </div>
                </div>

                <div id="interface-section" class="hidden flex-col gap-3 mt-4 pt-4 border-t border-border">
                    <details id="ligand-interface-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Protein-protein interfaces
                            </span>
                            <span class="font-mono text-[10px] text-muted">Chain-to-chain contact residues</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <span class="font-body-sm text-body-sm text-secondary">Residues from two chains close enough to touch where the proteins bind each other.</span>
                            <div class="flex flex-wrap items-end gap-3">
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Chain A</span>
                                    <select id="interface-chain-a" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono"></select>
                                </label>
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Chain B</span>
                                    <select id="interface-chain-b" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono"></select>
                                </label>
                                <button id="interface-analyze-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Analyze Interface</button>
                            </div>
                            <div id="interface-results" class="flex flex-col gap-3"></div>
                        </div>
                    </details>
                </div>
            </div>
        `,this.element=e,this.setupEventListeners(),this.populateStructurePicker(),this.populateDropdown(),e}setupEventListeners(){this.element.addEventListener(`click`,e=>{e.target&&e.target.closest(`#ligand-goto-workspace-btn`)&&this.onGoToWorkspace()}),this.element.querySelector(`#ligand-select`).addEventListener(`change`,async e=>{let t=e.target.value;this.selectedLigandId=t,await this.loadInteractions(t)}),this.element.querySelector(`#ligand-structure-select`).addEventListener(`change`,async e=>{await this.switchStructure(Number.parseInt(e.target.value,10))});let e=this.element.querySelector(`#pocket-color-mode-select`);e&&e.addEventListener(`change`,e=>{this.pocketColorMode=e.target.value,this.selectedLigandId&&typeof this.onLigandSelected==`function`&&this.onLigandSelected(this.currentStructureIndex,this.selectedLigandId,this.lastContacts,this.pocketColorMode)}),this.element.querySelector(`#interface-analyze-btn`).addEventListener(`click`,()=>this.analyzeInterface()),this.element.querySelector(`#prankweb-detect-btn`).addEventListener(`click`,()=>this.runPrankwebDetection())}populateStructurePicker(){if(!this.element)return;let e=this.element.querySelector(`#ligand-structure-select`);e.innerHTML=``,this.selectedPDBs.forEach((t,n)=>{let r=document.createElement(`option`);r.value=String(n),r.textContent=t,n===this.currentStructureIndex&&(r.selected=!0),e.appendChild(r)}),e.classList.toggle(`hidden`,this.selectedPDBs.length<=1)}_clearPrankwebUI(){if(!this.element)return;let e=this.element.querySelector(`#prankweb-pockets-section`),t=this.element.querySelector(`#prankweb-pockets-table-body`),n=this.element.querySelector(`#prankweb-feedback`);e&&(e.classList.add(`hidden`),e.classList.remove(`flex`)),t&&(t.innerHTML=``),n&&(n.textContent=``)}async switchStructure(e){if(e===this.currentStructureIndex)return;let t=++this._switchToken;this._prankwebToken++,this.currentStructureIndex=e,this.selectedLigandId=``,this._clearPrankwebUI(),this.clearTable(),this.onLigandSelected(this.currentStructureIndex,``);let n=this.selectedPDBs[e];!this.currentRunId&&n&&this.onSwitchStructure&&this.onSwitchStructure(n);try{let e=await O(n,this.currentRunId);if(t!==this._switchToken)return;this.ligandsList=e.ligands||[]}catch(e){if(t!==this._switchToken)return;console.error(`Failed to load ligands for structure:`,e),this.ligandsList=[]}this.populateDropdown(),this.clearTable(),await this.loadAvailableChains(),t===this._switchToken&&await this.loadCandidatePockets()}updateLigands(e,t,n,r=null,i=0){this._switchToken++,this._prankwebToken++,this.ligandsList=e||[],this.currentRunId=t,n&&(this.selectedPDBs=n),this.currentStructureIndex=i>=0&&i<this.selectedPDBs.length?i:0,this.selectedLigandId=``,this.pocketSimilarity=r,this._clearPrankwebUI(),this.populateStructurePicker(),this.populateDropdown(),this.clearTable(),this.renderPocketSimilarity(),this.loadAvailableChains(),this.loadCandidatePockets()}async loadAvailableChains(){if(!this.element)return;let e=this.selectedPDBs[this.currentStructureIndex];if(!e)this.availableChains=[],this.renderInterfaceSection();else{try{let t=(await x([e])).chains?.[e];this.availableChains=(t?.chains||[]).map(e=>e.id)}catch(e){console.error(`Failed to load chain list for interface analysis:`,e),this.availableChains=[]}this.renderInterfaceSection()}}async loadCandidatePockets(){if(!this.element)return;let e=this.element.querySelector(`#candidate-pockets-section`),t=this.element.querySelector(`#prankweb-container`),n=this.selectedPDBs[this.currentStructureIndex],r=this._switchToken,i=!!(n&&this.ligandsList.length===0);if(t&&(t.classList.toggle(`hidden`,!i),t.classList.toggle(`flex`,i)),!i)e.classList.add(`hidden`),e.classList.remove(`flex`);else try{let e=await de(n,this.currentRunId);if(r!==this._switchToken)return;this.renderCandidatePockets(e.pockets||[])}catch(e){if(r!==this._switchToken)return;console.error(`Failed to load candidate pockets:`,e),this.renderCandidatePockets([])}}renderCandidatePockets(e){if(!this.element)return;let t=this.element.querySelector(`#candidate-pockets-section`),n=this.element.querySelector(`#candidate-pockets-table-body`);!e||e.length===0?(t.classList.add(`hidden`),t.classList.remove(`flex`)):(t.classList.remove(`hidden`),t.classList.add(`flex`),n.innerHTML=``,e.forEach(e=>{let t=document.createElement(`tr`);t.className=`hover:bg-surface-raised transition-colors cursor-pointer group focus:outline-none`,t.setAttribute(`role`,`button`),t.setAttribute(`tabindex`,`0`),t.title=`Click to inspect pocket-lining residues in 3D`;let r=()=>{if(typeof this.onResidueSelected==`function`&&e.residues?.length>0){let t=e.residues[0];this.onResidueSelected(this.currentStructureIndex,t.chain,t.resi,this.currentRunId?null:t.resi)}};t.addEventListener(`click`,r),t.addEventListener(`keydown`,e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),r())});let i=document.createElement(`td`);i.className=`py-1.5 font-bold`,i.textContent=e.rank,t.appendChild(i);let a=(e.residues||[]).map(e=>`${e.resn} ${e.chain}${e.resi}`).join(`, `),o=document.createElement(`td`);o.className=`px-3 py-1.5`;let s=document.createElement(`span`);s.className=`block max-w-[280px] truncate`,s.title=a,s.textContent=a,o.appendChild(s),t.appendChild(o);let c=document.createElement(`td`);c.className=`px-3 py-1.5 text-right font-semibold`,c.textContent=e.score,t.appendChild(c);let l=document.createElement(`td`);l.className=`px-3 py-1.5 text-right font-mono text-accent`,l.textContent=e.volume_estimate_a3==null?`--`:`${e.volume_estimate_a3} Å³`,t.appendChild(l),n.appendChild(t)}))}async runPrankwebDetection(){let e=this.element.querySelector(`#prankweb-detect-btn`),t=this.element.querySelector(`#prankweb-feedback`),n=this.selectedPDBs[this.currentStructureIndex];if(!n)return;let r=++this._prankwebToken;e.disabled=!0,t.textContent=`Submitting to PrankWeb…`;try{let e=await re(n,this.currentRunId);if(r!==this._prankwebToken)return;t.textContent=`Running P2Rank (this can take a minute)…`;let i=await D(e.job_id,{intervalMs:8e3});if(r!==this._prankwebToken)return;if(i.status===`failed`){t.textContent=i.error||`PrankWeb pocket detection failed.`;return}let a=i.prediction?.pockets||[];t.textContent=a.length>0?`Found ${a.length} real pocket(s).`:`No real pockets detected for this structure.`,this.renderPrankwebPockets(a)}catch(e){if(r!==this._prankwebToken)return;console.error(`PrankWeb pocket detection failed:`,e),t.textContent=e.message||`PrankWeb pocket detection failed.`}finally{r===this._prankwebToken&&(e.disabled=!1)}}renderPrankwebPockets(e){let t=this.element.querySelector(`#prankweb-pockets-section`),n=this.element.querySelector(`#prankweb-pockets-table-body`);!e||e.length===0?(t.classList.add(`hidden`),t.classList.remove(`flex`)):(t.classList.remove(`hidden`),t.classList.add(`flex`),n.innerHTML=``,e.forEach(e=>{let t=document.createElement(`tr`);t.className=`hover:bg-surface-raised transition-colors cursor-pointer group focus:outline-none`,t.setAttribute(`role`,`button`),t.setAttribute(`tabindex`,`0`),t.title=`Click to inspect pocket-lining residues in 3D`;let r=()=>{if(typeof this.onResidueSelected==`function`&&e.residues?.length>0){let t=e.residues[0].split(`_`),n=t[0]||`A`,r=Number.parseInt(t[1],10),i=Number.isNaN(r)?null:r;this.onResidueSelected(this.currentStructureIndex,n,i,this.currentRunId?null:i)}};t.addEventListener(`click`,r),t.addEventListener(`keydown`,e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),r())});let i=document.createElement(`td`);i.className=`py-1.5 font-bold`,i.textContent=e.rank,t.appendChild(i);let a=(e.residues||[]).map(e=>e.replace(`_`,``)).join(`, `),o=document.createElement(`td`);o.className=`px-3 py-1.5`;let s=document.createElement(`span`);s.className=`block max-w-[280px] truncate`,s.title=a,s.textContent=a,o.appendChild(s),t.appendChild(o);let c=document.createElement(`td`);c.className=`px-3 py-1.5 text-right font-semibold`,c.textContent=e.score,t.appendChild(c);let l=document.createElement(`td`);l.className=`px-3 py-1.5 text-right font-mono text-success`,l.textContent=e.probability,t.appendChild(l),n.appendChild(t)}))}renderInterfaceSection(){if(!this.element)return;let e=this.element.querySelector(`#interface-section`),t=this.element.querySelector(`#interface-chain-a`),n=this.element.querySelector(`#interface-chain-b`),r=this.element.querySelector(`#interface-results`);if(r.innerHTML=``,this.availableChains.length<2){e.classList.add(`hidden`),e.classList.remove(`flex`);return}e.classList.remove(`hidden`),e.classList.add(`flex`);let i=(e,t)=>{e.innerHTML=``,this.availableChains.forEach((n,r)=>{let i=document.createElement(`option`);i.value=n,i.textContent=n,r===t&&(i.selected=!0),e.appendChild(i)})};i(t,0),i(n,1)}async analyzeInterface(){if(!this.element)return;let e=this.element.querySelector(`#interface-chain-a`).value,t=this.element.querySelector(`#interface-chain-b`).value,n=this.element.querySelector(`#interface-results`);if(!e||!t||e===t)n.innerHTML=`<div class="font-body-sm text-body-sm text-secondary py-2">Select two different chains.</div>`;else{n.innerHTML=`
            <div class="font-body-sm text-body-sm text-secondary py-2">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span> Analyzing interface...
            </div>
        `;try{let n=await si(this.selectedPDBs[this.currentStructureIndex],e,t,this.currentRunId);this.renderInterfaceResults(n.interface)}catch(e){console.error(`Failed to analyze interface:`,e),n.innerHTML=`<div class="font-body-sm text-body-sm text-secondary py-2">Failed to analyze interface.</div>`}}}renderInterfaceResults(e){let t=this.element.querySelector(`#interface-results`);if(t.innerHTML=``,!e||e.error){let n=document.createElement(`div`);n.className=`font-body-sm text-body-sm text-secondary py-2`,n.textContent=e?.error||`No interface data returned.`,t.appendChild(n);return}let n=document.createElement(`span`);n.className=`font-label-sm text-label-sm text-secondary`,n.title=`Surface area that becomes solvent-inaccessible once these two chains bind - a larger value means a bigger, typically tighter-binding interface`,n.textContent=`Buried interface area: ${e.buried_area?.toFixed(1)??`--`} Å²`,t.appendChild(n);let r=(e,t)=>{let n=document.createElement(`div`);n.className=`flex flex-col gap-1.5`;let r=document.createElement(`span`);if(r.className=`font-label-sm text-label-sm text-secondary uppercase`,r.textContent=e,n.appendChild(r),!t||t.length===0){let e=document.createElement(`div`);return e.className=`font-body-sm text-body-sm text-secondary py-1`,e.textContent=`No contact residues found.`,n.appendChild(e),n}let i=document.createElement(`table`);i.className=`w-full text-left border-collapse`,i.innerHTML=`
                <thead class="font-label-sm text-label-sm text-secondary">
                    <tr>
                        <th class="px-0 py-1.5 border-b border-border font-medium">Residue</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium">Chain</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium text-right">Resi</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium text-right">Dist (Å)</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium">Type</th>
                    </tr>
                </thead>
            `;let a=document.createElement(`tbody`);return a.className=`font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle`,t.forEach(e=>a.appendChild(lo(e))),i.appendChild(a),n.appendChild(i),n};t.appendChild(r(`Chain ${e.chain_a} contacts`,e.chain_a_contacts)),t.appendChild(r(`Chain ${e.chain_b} contacts`,e.chain_b_contacts))}renderPocketSimilarity(){if(!this.element)return;let e=this.element.querySelector(`#pocket-similarity-section`),t=this.element.querySelector(`#pocket-similarity-heatmap`),n=this.pocketSimilarity;if(!n?.data?.length||n.data.length<2){e.classList.add(`hidden`),e.classList.remove(`flex`);return}if(e.classList.remove(`hidden`),e.classList.add(`flex`),typeof Plotly>`u`){t.innerHTML=`<div class="text-secondary font-body-sm py-4">Plotly charting library unavailable offline.</div>`;return}let r=n.columns.map(e=>{let t=e.indexOf(`:`);return t===-1?e:`${e.slice(0,t)}<br>${e.slice(t+1)}`}),i={z:n.data,x:r,y:r,type:`heatmap`,colorscale:`RdBu`,reversescale:!0,zmin:0,zmax:1};Plotly.newPlot(t,[i],{height:320,margin:{l:90,r:20,t:10,b:90},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`}},{responsive:!0,displayModeBar:!1})}populateDropdown(){if(!this.element)return;let e=this.element.querySelector(`#ligand-select`);if(e.innerHTML=``,this.renderVerdictBanner(),this.ligandsList.length===0){e.innerHTML=`<option value="">No Ligands Loaded</option>`,e.disabled=this.selectedPDBs.length===0;return}e.disabled=!1;let t=document.createElement(`option`);t.value=``,t.innerText=`Select a Ligand`,e.appendChild(t),this.ligandsList.forEach(t=>{let n=document.createElement(`option`);n.value=t.id,n.innerText=`${t.name} (Chain ${t.chain}, Resi ${t.resi})`,this.selectedLigandId===t.id&&(n.selected=!0),e.appendChild(n)})}renderVerdictBanner(){if(!this.element)return;let e=this.element.querySelector(`#ligand-verdict-banner`);if(!e)return;let t=this.selectedPDBs[this.currentStructureIndex];if(!t){e.classList.add(`hidden`),e.classList.remove(`flex`),e.innerHTML=``;return}e.classList.remove(`hidden`),e.classList.add(`flex`),e.innerHTML=`
            <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary" data-field="title"></span>
                <span class="px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold" data-field="badge"></span>
            </div>
            <p class="font-body-sm text-body-sm text-primary leading-relaxed" data-field="desc"></p>
        `;let n=e.querySelector(`[data-field="title"]`),r=e.querySelector(`[data-field="badge"]`),i=e.querySelector(`[data-field="desc"]`);if(n.textContent=`Binding Pocket Summary (${t})`,this.ligandsList.length>0){let e=[...new Set(this.ligandsList.map(e=>e.name))].join(`, `);r.className=`px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold bg-success/15 text-success border-success/30`,r.textContent=`${this.ligandsList.length} Bound Ligand${this.ligandsList.length===1?``:`s`}`,i.innerHTML=``,i.appendChild(document.createTextNode(`Detected bound molecule${this.ligandsList.length===1?``:`s`} (`));let n=document.createElement(`strong`);n.className=`font-mono`,n.textContent=e,i.appendChild(n),i.appendChild(document.createTextNode(`) in `));let a=document.createElement(`strong`);a.className=`font-mono`,a.textContent=t,i.appendChild(a),i.appendChild(document.createTextNode(`. Select a ligand from the top-right dropdown to highlight its 3D binding pocket and inspect contacting amino acids.`))}else{r.className=`px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold bg-warning/15 text-warning border-warning/30`,r.textContent=`Apo Structure (No Bound Ligands)`,i.innerHTML=``,i.appendChild(document.createTextNode(`No small-molecule ligands are co-crystallized in `));let e=document.createElement(`strong`);e.className=`font-mono`,e.textContent=t,i.appendChild(e),i.appendChild(document.createTextNode(`. Review the `));let n=document.createElement(`strong`);n.className=`text-secondary`,n.textContent=`Candidate binding pockets`,i.appendChild(n),i.appendChild(document.createTextNode(` section below to explore predicted surface cavities.`))}}clearTable(){if(!this.element)return;let e=this.element.querySelector(`#ligand-pocket-desc`);if(e){if(e.replaceChildren(),this.selectedPDBs.length===0){e.appendChild(document.createTextNode(`Add 1 or more protein structures in the `));let t=document.createElement(`button`);t.type=`button`,t.id=`ligand-goto-workspace-btn`,t.className=`text-accent underline font-medium hover:opacity-80`,t.textContent=`Workspace`,e.appendChild(t),e.appendChild(document.createTextNode(` to analyze bound drugs, pocket geometry, and ChEMBL bioactivity.`))}else e.appendChild(document.createTextNode(this.ligandsList.length>0?`Choose a bound ligand above to inspect its 3D binding pocket, interactions, and ChEMBL potency.`:`Select candidate cavities or run PrankWeb geometry prediction below.`))}let t=this.element.querySelector(`#ligand-interactions-section`);if(t){let e=this.selectedPDBs.length===0||this.ligandsList.length===0;t.classList.toggle(`hidden`,e)}let n=this.element.querySelector(`#pocket-metrics-row`);n&&(n.classList.add(`hidden`),n.classList.remove(`flex`));let r=this.element.querySelector(`#ligand-2d-section`);r&&(r.classList.add(`hidden`),r.classList.remove(`flex`)),this.element.querySelector(`#ligand-chemistry-info`)?.classList.add(`hidden`);let i=this.element.querySelector(`#ligand-analogs-info`);i&&(i.classList.add(`hidden`),i.classList.remove(`flex`),i.innerHTML=``);let a=this.element.querySelector(`#ligand-bioactivity-info`);a&&(a.classList.add(`hidden`),a.classList.remove(`flex`),a.innerHTML=``);let o=this.element.querySelector(`#ligand-pharmacology-info`);o&&(o.classList.add(`hidden`),o.classList.remove(`flex`),o.innerHTML=``),this.lastPharmacology=null,this.element.querySelector(`#interaction-count`).innerText=`0 Found`,this.lastContacts=[],this.element.querySelector(`#interactions-table-body`).innerHTML=`
            <tr>
                <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                    Select a ligand to populate interactions.
                </td>
            </tr>
        `}async loadInteractions(e){if(!this.element)return;this.selectedLigandId=e;let t=++this._interactionToken,n=this.element.querySelector(`#ligand-interactions-section`),r=this.element.querySelector(`#interactions-table-body`),i=this.element.querySelector(`#ligand-pocket-desc`),a=this.element.querySelector(`#interaction-count`),o=this.element.querySelector(`#ligand-sasa-badge`),s=this.element.querySelector(`#ligand-volume-badge`),c=this.element.querySelector(`#ligand-hydrophobic-badge`),l=this.element.querySelector(`#pocket-metrics-row`);if(!e)this.clearTable(),this.onLigandSelected(this.currentStructureIndex,``);else{n?.classList.remove(`hidden`),r.innerHTML=`
            <tr>
                <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Analyzing interactions...
                </td>
            </tr>
        `;try{let n=await et(this.selectedPDBs[this.currentStructureIndex],e,this.currentRunId);if(t!==this._interactionToken||this.selectedLigandId!==e)return;let u=n?.interactions;if(!u||u.error)throw Error(u?.error||`Could not compute interactions for this ligand.`);let d=u.interactions||[];this.lastContacts=d,this.onLigandSelected(this.currentStructureIndex,e,d,this.pocketColorMode);let f=d.filter(e=>rs(e.resn||e.residue)).length,p=d.length>0?Math.round(f/d.length*100):0;i.innerText=`Detected ${d.length} contacting residue${d.length===1?``:`s`} near ${u.ligand||e.split(`_`)[0]} (${p}% hydrophobic lining).`,this.loadLigandChemistry(e),u.pocket_sasa||d.length>0?(o&&(o.innerText=u.pocket_sasa?`${u.pocket_sasa.toFixed(1)} Å²`:`-- Å²`),s&&(s.innerText=`${u.pocket_sasa?Math.round(.6*u.pocket_sasa**1.5):d.length*45} Å³`),c&&(c.innerText=`${p}%`),l&&(l.classList.remove(`hidden`),l.classList.add(`flex`))):l&&l.classList.add(`hidden`);let m=this.element.querySelector(`#ligand-2d-contact-map-container`),h=this.element.querySelector(`#ligand-2d-section`),g=e=>{this.element.querySelectorAll(`#interactions-table-body tr`).forEach(e=>{e.className=`hover:bg-surface-raised transition-colors cursor-pointer group`;for(let t of e.querySelectorAll(`td`))t.classList.remove(`text-tertiary`,`font-bold`)}),e&&(e.className=`row-selected cursor-pointer group`,e.querySelectorAll(`td`).forEach(e=>e.classList.add(`text-tertiary`,`font-bold`)))};m&&h&&d.length>0?(h.classList.remove(`hidden`),h.classList.add(`flex`),is(m,u.ligand||e.split(`_`)[0],d,e=>{let t=r.querySelector(`tr[data-contact-resi="${e.resi}"]`);g(t),this.onResidueSelected(this.currentStructureIndex,e.chain,e.resi,e.aligned_resi)})):h&&h.classList.add(`hidden`),a.innerText=`${d.length} Found`,r.innerHTML=``,d.length===0?r.innerHTML=`
                    <tr>
                        <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                            No specific interaction contacts found.
                        </td>
                    </tr>
                `:d.forEach(e=>{let t=lo(e);t.className=`hover:bg-surface-raised transition-colors cursor-pointer group`,t.dataset.contactResi=String(e.resi??``),t.setAttribute(`tabindex`,`0`),t.setAttribute(`role`,`button`);let n=()=>{g(t),this.onResidueSelected(this.currentStructureIndex,e.chain,e.resi,e.aligned_resi)};t.addEventListener(`click`,n),t.addEventListener(`keydown`,e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),n())}),r.appendChild(t)})}catch(e){if(t!==this._interactionToken)return;console.error(`Failed to load interactions:`,e),r.innerHTML=`
                <tr>
                    <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                        Failed to calculate pocket site contacts.
                    </td>
                </tr>
            `}}}async loadLigandChemistry(e){let t=this.element.querySelector(`#ligand-chemistry-info`),n=this.element.querySelector(`#ligand-analogs-info`),r=this.element.querySelector(`#ligand-bioactivity-info`),i=this.element.querySelector(`#ligand-pharmacology-info`);if(!t)return;let a=++this._chemToken,o=this.ligandsList.find(t=>t.id===e),s=o?o.name:e.split(`_`)[0];t.textContent=`Looking up ligand chemistry…`,t.classList.remove(`hidden`),n&&(n.classList.add(`hidden`),n.classList.remove(`flex`),n.innerHTML=``),r&&(r.classList.add(`hidden`),r.classList.remove(`flex`),r.innerHTML=``),i&&(i.classList.add(`hidden`),i.classList.remove(`flex`),i.innerHTML=``),this.lastPharmacology=null;try{let[n,r]=await Promise.all([le(s),ue(s).catch(()=>null)]);if(a!==this._chemToken||this.selectedLigandId!==e)return;if(!n.chemistry){t.textContent=`${s}: no chemistry data found.`;return}let i=n.chemistry,o=[i.name,i.formula].filter(Boolean);t.textContent=o.length>0?o.join(` · `):`${s}: no chemistry data found.`,t.title=i.smiles?`SMILES: ${i.smiles}`:``,this.renderLigandAnalogs(n.pubchem_analogs),this.renderLigandBioactivity(n.chembl_bioactivity),this.lastPharmacology=r,this._syncPharmacologyVisibility()}catch(e){if(a!==this._chemToken)return;console.error(`Failed to load ligand chemistry:`,e),t.textContent=`${s}: chemistry lookup failed.`}}_syncPharmacologyVisibility(){let e=this.element?.querySelector(`#ligand-pharmacology-info`);e&&(!this.lastPharmacology||I()===`explorer`?(e.classList.add(`hidden`),e.classList.remove(`flex`),e.innerHTML=``):cd(e,this.lastPharmacology))}renderLigandAnalogs(e){let t=this.element.querySelector(`#ligand-analogs-info`);if(!t||!e||e.length===0)return;t.classList.remove(`hidden`),t.classList.add(`flex`);let n=document.createElement(`span`);n.textContent=`Similar known compounds:`,t.appendChild(n),e.forEach(({cid:e,url:n})=>{let r=document.createElement(`a`);r.href=n,r.target=`_blank`,r.rel=`noopener noreferrer`,r.className=`text-accent hover:underline`,r.textContent=`CID ${e}`,t.appendChild(r)})}renderLigandBioactivity(e){let t=this.element.querySelector(`#ligand-bioactivity-info`);if(!t||!e||e.length===0)return;t.classList.remove(`hidden`),t.classList.add(`flex`);let n=document.createElement(`span`);n.className=`font-label-sm text-[11px] uppercase tracking-wider text-secondary`,n.textContent=`Known bioactivity (ChEMBL Potency Intelligence):`,t.appendChild(n),e.forEach(({target:e,type:n,value:r,units:i})=>{let a=document.createElement(`div`);a.className=`flex flex-wrap items-center justify-between gap-2 py-1 px-2 rounded bg-surface-raised border border-border-subtle`;let o=document.createElement(`span`);o.className=`font-mono text-primary`,o.textContent=`${e||`Unknown target`}: ${n} ${r} ${i||``}`.trim(),a.appendChild(o);let s=Number(r),c=String(i||``).toLowerCase();if(!Number.isNaN(s)&&(c===`nm`||c===`um`||c===`µm`)){let e=c===`nm`?s:s*1e3,t=document.createElement(`span`);e<100?(t.className=`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold bg-success/15 text-success border-success/30`,t.textContent=`High Potency (<100 nM)`):e<=1e3?(t.className=`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold bg-accent-muted text-accent border-accent/30`,t.textContent=`Moderate Potency (Sub-µM)`):(t.className=`px-1.5 py-0.5 rounded border font-mono text-[10px] text-secondary border-border-subtle`,t.textContent=`Micromolar Hit`),a.appendChild(t)}t.appendChild(a)})}},dd=[{key:`summary`,label:`Summary`},{key:`insights`,label:`Insights`},{key:`heatmap`,label:`RMSD Heatmap`},{key:`tree`,label:`Phylogenetic Tree`},{key:`matrix`,label:`RMSD Matrix`}],ef={hydrophobic:`#f4a636`,polar:`#2ecc71`,basic:`#3498db`,acidic:`#e74c3c`,special:`#9b59b6`},tf={A:`hydrophobic`,V:`hydrophobic`,L:`hydrophobic`,I:`hydrophobic`,M:`hydrophobic`,F:`hydrophobic`,W:`hydrophobic`,C:`hydrophobic`,S:`polar`,T:`polar`,N:`polar`,Q:`polar`,Y:`polar`,K:`basic`,R:`basic`,H:`basic`,D:`acidic`,E:`acidic`,G:`special`,P:`special`};function nf(e){return ef[tf[e]]||`#7f8c8d`}var rf=class e{currentRunId=null;element=null;stats={rmsd:null,aligned_length:null,seq_identity:null,seq_similarity:null};motifMatches=null;highlightChains=null;_lastToolRunId=null;_cachedClustalFasta=null;_cachedConservation=null;_cachedMotifQuery=``;_cachedMotifHtml=``;constructor(e={}){this.onHighlightResidues=e.onHighlightResidues||(()=>{}),this.onOpenExportStudio=e.onOpenExportStudio||(()=>{}),this.onGoToWorkspace=e.onGoToWorkspace||(()=>{})}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-sequence-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Alignment Report</span>
                    <h2 class="section-title">Sequence &amp; identity</h2>
                </div>
            </header>

            <div class="section-body flex flex-col gap-10">
                <div id="sequence-verdict-banner" class="hidden flex-col gap-2 p-4 rounded-lg bg-surface-raised border border-border-subtle"></div>

                <div id="alignment-stats-container" class="grid grid-cols-2 sm:grid-cols-4 gap-6">
                    <div class="stat-row stat-primary">
                        <span class="stat-key">${M(`rmsd`,`RMSD`)}</span>
                        <span id="stat-rmsd" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Aligned length</span>
                        <span id="stat-length" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Seq identity</span>
                        <span id="stat-identity" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Seq similarity</span>
                        <span id="stat-similarity" class="stat-value">--</span>
                    </div>
                </div>

                <div class="flex flex-col gap-3">
                    <span class="eyebrow">Sequence alignment view</span>
                    <div class="font-body-sm text-body-sm text-secondary leading-relaxed">
                        Coloring shows identity across the structures loaded in this run, not true evolutionary conservation - see "True sequence-only MSA" below for a real homolog-based conservation profile.
                    </div>
                    <div id="sequence-alignment-grid-wrapper" class="overflow-x-auto rounded-md max-h-[350px]">
                        <div class="flex flex-col items-center justify-center py-10 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-3">
                            <span class="material-symbols-outlined text-[28px] text-accent">format_align_left</span>
                            <div class="flex flex-col gap-1 max-w-md">
                                <span class="font-body-md text-body-md font-semibold text-primary">Awaiting Structural Alignment</span>
                                <span class="font-body-sm text-body-sm text-secondary">Add 2 or more structures in the Workspace to generate aligned sequence positions, conservation scores, and export files.</span>
                            </div>
                            <button type="button" id="sequence-goto-workspace-btn" class="btn-primary py-1.5 px-4 rounded-md font-label-md text-label-md mt-1">Go to Workspace</button>
                        </div>
                    </div>
                </div>

                <div id="sequence-export-section" class="flex flex-col gap-4 border-t border-border pt-6">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Export &amp; reports</span>
                        <button id="sequence-open-export-studio-btn" type="button" class="btn-secondary px-3 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[15px] text-accent">tune</span>
                            <span>Open Export Studio</span>
                        </button>
                    </div>

                    <div id="sequence-quick-exports" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <a id="download-report-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">picture_as_pdf</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">PDF Summary Report</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">mustang_report.pdf</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">Download PDF</span>
                        </a>
                        <a id="download-pdb-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">view_in_ar</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">Superimposed 3D PDB</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">alignment.pdb</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">View PDB</span>
                        </a>
                        <a id="download-notebook-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">menu_book</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">Interactive HTML Notebook</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">lab_notebook.html</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">View Notebook</span>
                        </a>
                        <a id="download-zip-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">folder_zip</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">Complete Results Bundle</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">everything.zip</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">Download Everything</span>
                        </a>
                    </div>

                    <details id="sequence-all-exports-disclosure" class="group pt-1">
                        <summary class="flex items-center gap-1.5 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden w-fit">
                            <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                            <span>All individual files &amp; PDF section filters (FASTA, CSV, PyMOL, ChimeraX, Jupyter, Citations)</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">alignment.fasta</span>
                                    <a id="download-fasta-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">View FASTA</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">lab_notebook.ipynb</span>
                                    <a id="download-notebook-ipynb-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download Jupyter Notebook</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">rmsd_matrix.csv</span>
                                    <a id="download-rmsd-csv-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download CSV</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">rmsd_heatmap.png</span>
                                    <a id="download-heatmap-png-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download PNG</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">tree.newick</span>
                                    <a id="download-newick-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download Tree</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">session.pml</span>
                                    <a id="download-pymol-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download PyMOL Script</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">session.cxc</span>
                                    <a id="download-chimerax-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download ChimeraX Script</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">citations.txt</span>
                                    <a id="download-citations-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Export Citations</a>
                                </div>
                            </div>
                            <div id="report-section-checklist" class="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                                ${dd.map(e=>`
                                    <label class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary cursor-pointer">
                                        <input type="checkbox" class="report-section-checkbox rounded border-border bg-surface-raised text-accent focus:ring-2 focus:ring-accent focus:ring-offset-1" value="${e.key}" checked/>
                                        ${e.label}
                                    </label>
                                `).join(``)}
                            </div>
                        </div>
                    </details>
                </div>

                <div id="sequence-tools-section" class="flex flex-col gap-3 border-t border-border pt-6">
                    <span class="font-label-sm text-[11px] font-mono uppercase tracking-wider text-muted">Optional Sequence Tools</span>

                    <details id="sequence-motif-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Sequence motif search
                            </span>
                            <span class="font-mono text-[10px] text-muted">Find &amp; highlight patterns in 3D</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="font-body-sm text-body-sm text-secondary leading-relaxed">
                                Search for a residue motif (e.g. <code>RYY</code>, <code>G.G</code>, <code>G-X-P</code> — <code>X</code>/<code>.</code>/<code>-</code> act as single-residue wildcards) and highlight every match in the 3D viewer.
                            </div>
                            <div class="flex flex-wrap gap-2">
                                <input id="motif-search-input" type="text" placeholder="e.g. RYY or G.G" aria-label="Residue motif to search for" class="flex-1 min-w-[160px] bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary uppercase" />
                                <button id="motif-search-btn" class="btn-primary py-2 px-4 rounded-md font-label-md text-label-md" disabled>Search</button>
                            </div>
                            <div id="motif-results-container"></div>
                        </div>
                    </details>

                    <details id="sequence-clustalo-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                True sequence-only MSA (Clustal Omega)
                            </span>
                            <span class="font-mono text-[10px] text-muted">Compare pure sequence vs. 3D alignment</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="font-body-sm text-body-sm text-secondary leading-relaxed flex-1">
                                    Independent of Mustang's structural alignment above - a real multiple sequence alignment computed purely from each structure's own sequence, via EBI's public Clustal Omega service. Can disagree with the structural alignment for divergent sequences with similar folds.
                                </div>
                                <button id="clustalo-run-btn" class="btn-secondary py-1.5 px-3 rounded-md font-label-md text-label-md shrink-0" disabled>Run true sequence alignment</button>
                            </div>
                            <details class="webhook-disclosure group mt-1">
                                <summary class="flex items-center gap-1 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden w-fit">
                                    <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-90">chevron_right</span>
                                    <span>Advanced: Webhook notification when job finishes (optional)</span>
                                </summary>
                                <div class="pt-2 pl-4">
                                    <input id="clustalo-webhook-url" type="url" aria-label="Webhook URL for Clustal Omega completion notification" placeholder="https://..." class="max-w-[320px] bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" />
                                </div>
                            </details>
                            <div id="clustalo-result-wrapper" class="overflow-x-auto rounded-md max-h-[350px]"></div>
                        </div>
                    </details>

                    <details id="sequence-conservation-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Real evolutionary conservation (NCBI BLAST)
                            </span>
                            <span class="font-mono text-[10px] text-muted">Shannon entropy across homologs</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="font-body-sm text-body-sm text-secondary leading-relaxed flex-1">
                                    Searches NCBI BLAST for real homologs of the selected structure's sequence, then scores real per-position conservation from their alignments (Shannon entropy) - genuinely different from the identity-based coloring above. Real BLAST searches commonly take several minutes.
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <select id="conservation-structure-select" aria-label="Structure to show conservation mapping for" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[160px]" disabled></select>
                                    <button id="conservation-run-btn" class="btn-secondary py-1.5 px-3 rounded-md font-label-md text-label-md" disabled>Find real homologs</button>
                                </div>
                            </div>
                            <details class="webhook-disclosure group mt-1">
                                <summary class="flex items-center gap-1 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden w-fit">
                                    <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-90">chevron_right</span>
                                    <span>Advanced: Webhook notification when job finishes (optional)</span>
                                </summary>
                                <div class="pt-2 pl-4">
                                    <input id="conservation-webhook-url" type="url" aria-label="Webhook URL for NCBI BLAST completion notification" placeholder="https://..." class="max-w-[320px] bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" />
                                </div>
                            </details>
                            <div id="conservation-result-wrapper" class="overflow-x-auto rounded-md max-h-[350px]"></div>
                            <div id="conservation-logo-plotly" class="w-full h-[160px] hidden"></div>
                        </div>
                    </details>
                </div>
            </div>
        `,this.element=e,this.setupEventListeners(),this.refreshStats(),e}setupEventListeners(){this.element.addEventListener(`click`,e=>{e.target&&e.target.closest(`#sequence-goto-workspace-btn`)&&this.onGoToWorkspace()}),this.element.querySelectorAll(`.report-section-checkbox`).forEach(e=>{e.addEventListener(`change`,()=>this.updateReportLink())});let e=this.element.querySelector(`#motif-search-input`);this.element.querySelector(`#motif-search-btn`).addEventListener(`click`,()=>this.searchMotif(e.value)),e.addEventListener(`keydown`,t=>{t.key===`Enter`&&this.searchMotif(e.value)}),this.element.querySelector(`#clustalo-run-btn`).addEventListener(`click`,()=>this.runClustalOmegaAlignment()),this.element.querySelector(`#conservation-run-btn`).addEventListener(`click`,()=>this.runConservationSearch()),this.element.querySelector(`#sequence-open-export-studio-btn`)?.addEventListener(`click`,()=>this.onOpenExportStudio())}async searchMotif(e){if(!this.currentRunId||!e?.trim())return;let t=this.element.querySelector(`#motif-results-container`);t.innerHTML=`
            <div class="text-center py-4 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Searching...
            </div>
        `;try{let t=e.trim(),n=await k(this.currentRunId,t);this._cachedMotifQuery=t,this.motifMatches=n.motif_matches||{},this.highlightChains=n.highlight_chains||{},this.renderMotifResults()}catch(e){console.error(`Motif search failed:`,e),t.innerHTML=`
                <div class="text-center py-4 text-error font-body-sm">
                    Motif search failed.
                </div>
            `}}renderMotifResults(){let e=this.element.querySelector(`#motif-results-container`),t=this.motifMatches||{},n=Object.keys(t);if(n.length===0){e.innerHTML=`
                <div class="text-center py-4 text-secondary font-body-sm">
                    No matches found for this motif pattern.
                </div>
            `;return}let r=n.reduce((e,n)=>e+t[n].length,0);e.innerHTML=``;let i=document.createElement(`div`);i.className=`text-success font-body-sm`,i.textContent=`Found ${r} matching residue position${r===1?``:`s`} across ${n.length} structure${n.length===1?``:`s`}.`,e.appendChild(i);let a=document.createElement(`table`);a.className=`w-full text-left border-collapse mt-2`;let o=document.createElement(`tbody`);n.forEach(e=>{let n=document.createElement(`tr`);n.className=`border-b border-border-subtle`;let r=document.createElement(`td`);r.className=`py-1.5 pr-4 font-body-sm font-mono text-primary`,r.textContent=e;let i=document.createElement(`td`);i.className=`py-1.5 font-body-sm font-mono text-secondary`,i.textContent=t[e].join(`, `),n.appendChild(r),n.appendChild(i),o.appendChild(n)}),a.appendChild(o),e.appendChild(a);let s=document.createElement(`button`);s.className=`btn-primary py-2 px-4 rounded-md font-label-md text-label-md mt-3`,s.textContent=`Highlight Motif in 3D Viewer`,s.addEventListener(`click`,()=>this.onHighlightResidues(this.highlightChains)),e.appendChild(s)}updateReportLink(){if(!this.element)return;let e=this.element.querySelector(`#download-report-link`);if(!this.currentRunId)return;let t=Array.from(this.element.querySelectorAll(`.report-section-checkbox`)),n=t.filter(e=>e.checked).map(e=>e.value);if(n.length===0){e.classList.add(`opacity-55`,`pointer-events-none`);return}e.classList.remove(`opacity-55`,`pointer-events-none`);let r=n.length===t.length;e.href=nn(this.currentRunId,r?null:n)}_restoreCachedToolsUI(){let e=this.element.querySelector(`#motif-search-input`);if(e&&(e.value=this._cachedMotifQuery),this.motifMatches!=null&&this.renderMotifResults(),this._cachedClustalFasta&&this.renderClustalOmegaResult(this._cachedClustalFasta),this._cachedConservation){let{header:e,profile:t,numHits:n}=this._cachedConservation;this.renderConservationResult(e,t,n)}}_clearToolsUI(){let e=this.element.querySelector(`#motif-search-input`),t=this.element.querySelector(`#motif-results-container`);e&&(e.value=``),t&&(t.innerHTML=``),this.element.querySelector(`#clustalo-result-wrapper`).innerHTML=``,this.element.querySelector(`#conservation-result-wrapper`).innerHTML=``;let n=this.element.querySelector(`#conservation-structure-select`);n.innerHTML=``,n.disabled=!0;let r=this.element.querySelector(`#conservation-logo-plotly`);r.innerHTML=``,r.classList.add(`hidden`)}updateResults(e,t){let n=e!=null&&e===this._lastToolRunId;this.currentRunId=e,this.stats=t||{},n||(this.motifMatches=null,this.highlightChains=null,this._cachedClustalFasta=null,this._cachedConservation=null,this._cachedMotifQuery=``,this._cachedMotifHtml=``,this._lastToolRunId=e||null),this.refreshStats(),this.loadSequenceGrid(),this.element&&(n?this._restoreCachedToolsUI():this._clearToolsUI())}_computeSequenceVerdict(e,t,n){let r,i,a;e<2?(r=`High 3D Shape Match`,i=`bg-success/15 text-success border-success/30`,a=`Nearly identical 3D fold (${e.toFixed(2)} Å RMSD)`):e<=4?(r=`Moderate 3D Match`,i=`bg-tertiary/15 text-tertiary border-tertiary/30`,a=`Shared structural core with local divergence (${e.toFixed(2)} Å RMSD)`):(r=`Divergent 3D Shapes`,i=`bg-error/15 text-error border-error/30`,a=`Significant 3D structural divergence (${e.toFixed(2)} Å RMSD)`);let o=n==null?``:` across ${n} aligned residues`,s=t==null?``:` (${t.toFixed(1)}% sequence identity)`,c;return c=e<2.5&&t!=null&&t<40?`Evolutionary insight: despite low sequence identity (${t.toFixed(1)}%), these proteins fold into nearly the same 3D architecture — demonstrating that 3D structure is conserved far longer than sequence.`:e<2?`These structures align closely${n==null?``:` across ${n} residues`}${s}. Click any column in the sequence grid below to highlight that residue position in the 3D viewer.`:e<=4?`These proteins share a common architectural core${o}${s}, with flexible loops or local shifts contributing to the ${e.toFixed(2)} Å difference.`:`These structures adopt substantially different conformations${s}. Check Analytics → Phylogeny & RMSF to inspect where they diverge.`,{badge:r,badgeClass:i,headline:a,takeaway:c}}_renderVerdictBanner(){let e=this.element?.querySelector(`#sequence-verdict-banner`);if(!e)return;let t=this.stats.rmsd==null?null:Number.parseFloat(this.stats.rmsd);if(!this.currentRunId||t==null||Number.isNaN(t)){e.classList.add(`hidden`),e.classList.remove(`flex`),e.innerHTML=``;return}let n=this.stats.seq_identity==null?null:Number.parseFloat(this.stats.seq_identity),r=this.stats.aligned_length??null,{badge:i,badgeClass:a,headline:o,takeaway:s}=this._computeSequenceVerdict(t,n,r);e.innerHTML=`
            <div class="flex items-center gap-2 flex-wrap">
                <span data-field="badge" class="px-2 py-0.5 rounded border font-mono text-[10px] uppercase tracking-wider ${a}"></span>
                <span data-field="headline" class="font-label-md text-label-md text-primary"></span>
            </div>
            <p data-field="takeaway" class="font-body-sm text-[12px] text-secondary leading-relaxed"></p>
        `,e.querySelector(`[data-field="badge"]`).textContent=i,e.querySelector(`[data-field="headline"]`).textContent=o,e.querySelector(`[data-field="takeaway"]`).textContent=s,e.classList.remove(`hidden`),e.classList.add(`flex`)}_renderEmptySequenceGrid(e){e&&(e.innerHTML=`
            <div class="flex flex-col items-center justify-center py-10 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-3">
                <span class="material-symbols-outlined text-[28px] text-accent">format_align_left</span>
                <div class="flex flex-col gap-1 max-w-md">
                    <span class="font-body-md text-body-md font-semibold text-primary">Awaiting Structural Alignment</span>
                    <span class="font-body-sm text-body-sm text-secondary">Add 2 or more structures in the Workspace to generate aligned sequence positions, conservation scores, and export files.</span>
                </div>
                <button type="button" id="sequence-goto-workspace-btn" class="btn-primary py-1.5 px-4 rounded-md font-label-md text-label-md mt-1">Go to Workspace</button>
            </div>
        `)}refreshStats(){if(!this.element)return;this._renderVerdictBanner();let e=!!this.currentRunId;this.element.querySelector(`#alignment-stats-container`)?.classList.toggle(`hidden`,!e),this.element.querySelector(`#sequence-export-section`)?.classList.toggle(`hidden`,!e),this.element.querySelector(`#sequence-tools-section`)?.classList.toggle(`hidden`,!e);let t=(t,n,r)=>{if(!e||t==null)return`--`;let i=Number.parseFloat(t);return Number.isNaN(i)?`--`:`${i.toFixed(n)}${r}`};this.element.querySelector(`#stat-rmsd`).innerText=t(this.stats.rmsd,2,` Å`),this.element.querySelector(`#stat-length`).innerText=e&&this.stats.aligned_length!=null?this.stats.aligned_length:`--`,this.element.querySelector(`#stat-identity`).innerText=t(this.stats.seq_identity,1,`%`),this.element.querySelector(`#stat-similarity`).innerText=t(this.stats.seq_similarity,1,`%`);let n=[[`#download-pdb-link`,()=>A(this.currentRunId)],[`#download-fasta-link`,()=>ut(this.currentRunId)],[`#download-notebook-link`,()=>rn(this.currentRunId)],[`#download-notebook-ipynb-link`,()=>an(this.currentRunId)],[`#download-citations-link`,()=>on(this.currentRunId)],[`#download-rmsd-csv-link`,()=>sn(this.currentRunId)],[`#download-heatmap-png-link`,()=>cn(this.currentRunId)],[`#download-newick-link`,()=>un(this.currentRunId)],[`#download-pymol-link`,()=>dn(this.currentRunId)],[`#download-chimerax-link`,()=>er(this.currentRunId)],[`#download-zip-link`,()=>ln(this.currentRunId)]];this.element.querySelector(`#motif-search-btn`).disabled=!e,this.element.querySelector(`#clustalo-run-btn`).disabled=!e,this.element.querySelector(`#conservation-run-btn`).disabled=!e;let r=this.element.querySelector(`#download-report-link`);if(e){for(let[e,t]of n){let n=this.element.querySelector(e);n&&(n.href=t(),n.classList.remove(`opacity-55`,`pointer-events-none`),n.removeAttribute(`aria-disabled`),n.tabIndex=0)}r.removeAttribute(`aria-disabled`),r.tabIndex=0,this.element.querySelectorAll(`.report-section-checkbox`).forEach(e=>{e.checked=!0}),this.updateReportLink()}else{for(let[e]of n){let t=this.element.querySelector(e);t&&(t.href=`#`,t.classList.add(`opacity-55`,`pointer-events-none`),t.setAttribute(`aria-disabled`,`true`),t.tabIndex=-1)}r.href=`#`,r.classList.add(`opacity-55`,`pointer-events-none`),r.setAttribute(`aria-disabled`,`true`),r.tabIndex=-1}}_buildPositionRulerRow(e){let t=document.createElement(`tr`);t.className=`border-b border-border-subtle`;let n=document.createElement(`th`);n.className=`sticky left-0 z-20 bg-surface text-muted pr-4 pl-2 font-mono text-[10px] border-r border-border text-left`,n.textContent=`Position`,t.appendChild(n);for(let n=0;n<e;n++){let e=n+1,r=document.createElement(`th`);r.className=`text-center font-mono text-[9px] text-muted select-none px-0 py-0.5`,r.style.minWidth=`22px`,r.textContent=e===1||e%10==0?String(e):``,t.appendChild(r)}return t}_buildSequenceRow(e,t,n){let r=document.createElement(`tr`);r.className=`border-b border-border-subtle`;let i=document.createElement(`td`);i.className=`sticky left-0 z-20 bg-surface-raised text-primary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm`,i.textContent=e,r.appendChild(i);for(let e=0;e<t.length;e++){let i=t[e],a=n[e],{bg:o,fg:s}=this._cellColorsFor(i,a),c=a>.5||i===`-`?`res-val `:``,l=document.createElement(`td`);l.dataset.col=String(e),l.tabIndex=0,l.setAttribute(`role`,`button`),l.setAttribute(`aria-label`,`Column ${e+1}, residue ${i}`),l.className=`${c}seq-res-cell text-center font-mono border border-border-subtle cursor-pointer hover:ring-1 hover:ring-accent focus:outline-none focus:ring-2 focus:ring-accent transition-all relative`,l.style.backgroundColor=o,l.style.minWidth=`22px`,l.style.height=`24px`,l.style.fontSize=`12px`,l.style.color=s,l.textContent=i,r.appendChild(l)}return r}_cellColorsFor(e,t){return e===`-`?{bg:`#2f3542`,fg:`#fff`}:t===1?{bg:`#ff4757`,fg:`#fff`}:t>.7?{bg:`#ffa502`,fg:`#100E0B`}:{bg:`transparent`,fg:`#fff`}}_buildConsensusRow(e){let t=document.createElement(`tr`);t.className=`bg-surface`;let n=document.createElement(`td`);return n.className=`sticky left-0 z-20 bg-surface text-secondary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm`,n.textContent=`Consensus`,t.appendChild(n),e.forEach((e,n)=>{let r=`\xA0`;e===1?r=`*`:e>.7?r=`:`:e>.5&&(r=`.`);let i=document.createElement(`td`);i.dataset.col=String(n),i.className=`text-center font-mono font-bold text-secondary`,i.style.minWidth=`22px`,i.style.height=`20px`,i.textContent=r,t.appendChild(i)}),t}_buildSequenceGridTable(e,t){let n=document.createElement(`table`);n.className=`text-left border-collapse`;let r=document.createElement(`tbody`),i=Math.max(0,...Object.values(e).map(e=>e.length));return i>0&&r.appendChild(this._buildPositionRulerRow(i)),Object.keys(e).forEach(n=>{r.appendChild(this._buildSequenceRow(n,e[n],t))}),r.appendChild(this._buildConsensusRow(t)),n.appendChild(r),n}async loadSequenceGrid(){if(!this.element)return;let e=this.element.querySelector(`#sequence-alignment-grid-wrapper`);if(!this.currentRunId)this.sequences=null,this._renderEmptySequenceGrid(e);else{e.innerHTML=`
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Parsing sequence alignment...
            </div>
        `;try{let{sequences:t,conservation:n}=await k(this.currentRunId);this.sequences=t,this._populateConservationStructureSelect(Object.keys(t));let r=this._buildSequenceGridTable(t,n);e.innerHTML=``,e.appendChild(r);let i=e=>{let t=parseInt(e.dataset.col,10);if(Number.isNaN(t))return;this.highlightColumn(t);let n=this.mapColumnToResidues(t);Object.keys(n).length>0&&this.onHighlightResidues(n)};e.querySelectorAll(`.seq-res-cell`).forEach(e=>{e.addEventListener(`click`,()=>i(e)),e.addEventListener(`keydown`,t=>{(t.key===`Enter`||t.key===` `)&&(t.preventDefault(),i(e))})})}catch(t){console.error(`Failed to render sequence alignment viewer:`,t),e.innerHTML=`
                <div class="text-center py-8 text-error font-body-sm">
                    Failed to parse alignment FASTA data.
                </div>
            `}}}mapColumnToResidues(e){if(!this.sequences)return{};let t={};return Object.keys(this.sequences).forEach((n,r)=>{let i=String.fromCharCode(65+r),a=this.sequences[n];if(e>=0&&e<a.length&&a[e]!==`-`){let n=0;for(let t=0;t<=e;t++)a[t]!==`-`&&n++;t[i]=[n]}}),t}highlightColumn(e){if(!this.element)return;this.element.querySelectorAll(`.seq-res-cell`).forEach(t=>{let n=parseInt(t.dataset.col,10)===e;t.classList.toggle(`ring-2`,n),t.classList.toggle(`ring-amber-400`,n),t.classList.toggle(`z-10`,n)});let t=this.element.querySelector(`.seq-res-cell[data-col="${e}"]`);t&&t.scrollIntoView?.({behavior:`smooth`,block:`nearest`,inline:`center`})}highlightColumnByResidue(e,t){if(!this.sequences||!t)return;let n=Object.keys(this.sequences),r=n[Math.max(0,(e||`A`).toUpperCase().charCodeAt(0)-65)]||n[0],i=this.sequences[r];if(!i)return;let a=0;for(let e=0;e<i.length;e++)if(i[e]!==`-`&&++a===Number(t)){this.highlightColumn(e);break}}static _parseFasta(e){let t={},n=null;return(e||``).split(/\r?\n/).forEach(e=>{e.startsWith(`>`)?(n=e.slice(1).trim(),t[n]=``):n&&(t[n]+=e.trim())}),t}async runClustalOmegaAlignment(){if(!this.currentRunId)return;let e=this.element.querySelector(`#clustalo-run-btn`),t=this.element.querySelector(`#clustalo-result-wrapper`);e.disabled=!0,t.innerHTML=`
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Submitting sequences to EBI Clustal Omega…
            </div>
        `;try{let e=await k(this.currentRunId),n=Object.fromEntries(Object.entries(e.sequences||{}).map(([e,t])=>[e,t.replaceAll(`-`,``)]));if(Object.keys(n).length<2){t.innerHTML=`<div class="text-center py-8 text-secondary font-body-sm">Need at least 2 structures for a sequence alignment.</div>`;return}let r=this.element.querySelector(`#clustalo-webhook-url`)?.value.trim(),i=r?await ee(n,r):await ee(n);t.innerHTML=`
                <div class="text-center py-8 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Waiting on EBI Clustal Omega (this can take a couple of minutes)…
                </div>
            `;let a=await D(i.job_id,{intervalMs:5e3});if(a.status===`failed`){t.innerHTML=`<div class="text-center py-8 text-error font-body-sm">Clustal Omega alignment failed: ${j(a.error||`unknown error`)}</div>`;return}this._cachedClustalFasta=a.aligned_fasta,this.renderClustalOmegaResult(a.aligned_fasta)}catch(e){console.error(`Clustal Omega alignment failed:`,e),t.innerHTML=`<div class="text-center py-8 text-error font-body-sm">Failed to run sequence-only alignment: ${j(e.message||`unknown error`)}</div>`}finally{e.disabled=!this.currentRunId}}renderClustalOmegaResult(t){let n=this.element.querySelector(`#clustalo-result-wrapper`),r=e._parseFasta(t),i=Object.keys(r);if(i.length===0){n.innerHTML=`<div class="text-center py-8 text-error font-body-sm">Could not parse the returned alignment.</div>`;return}let a=Math.max(...i.map(e=>r[e].length)),o=``;i.forEach(e=>{let t=r[e],n=``;for(let e=0;e<a;e++){let a=t[e]||`-`,o=a!==`-`&&i.every(t=>(r[t][e]||`-`)===a),s;s=o?`#ff4757`:a===`-`?`#2f3542`:`transparent`,n+=`<td class="text-center font-mono border border-border-subtle" style="background-color: ${s}; min-width: 22px; height: 24px; font-size: 12px; color: #fff;">${j(a)}</td>`}o+=`
                <tr class="border-b border-border-subtle">
                    <td class="sticky left-0 z-20 bg-surface-raised text-primary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm">${j(e)}</td>
                    ${n}
                </tr>
            `}),n.innerHTML=`
            <table class="text-left border-collapse">
                <tbody>
                    ${o}
                </tbody>
            </table>
        `}_populateConservationStructureSelect(e){let t=this.element.querySelector(`#conservation-structure-select`),n=t.value;t.innerHTML=``,e.forEach(e=>{let n=document.createElement(`option`);n.value=e,n.textContent=e,t.appendChild(n)}),t.disabled=e.length===0,e.includes(n)&&(t.value=n)}async runConservationSearch(){if(!this.currentRunId)return;let e=this.element.querySelector(`#conservation-structure-select`).value,t=this.element.querySelector(`#conservation-run-btn`),n=this.element.querySelector(`#conservation-result-wrapper`);if(!e)n.innerHTML=`<div class="text-center py-8 text-secondary font-body-sm">No structure available to search.</div>`;else{t.disabled=!0,n.innerHTML=`
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Submitting ${j(e)}'s sequence to NCBI BLAST…
            </div>
        `;try{let t=((await k(this.currentRunId)).sequences?.[e]||``).replaceAll(`-`,``);if(t.length<10){n.innerHTML=`<div class="text-center py-8 text-secondary font-body-sm">Sequence too short for a BLAST search.</div>`;return}let r=this.element.querySelector(`#conservation-webhook-url`)?.value.trim(),i=r?await te(t,r):await te(t);n.innerHTML=`
                <div class="text-center py-8 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Waiting on NCBI BLAST (real searches commonly take several minutes)…
                </div>
            `;let a=await D(i.job_id,{intervalMs:15e3});if(a.status===`failed`){n.innerHTML=`<div class="text-center py-8 text-error font-body-sm">BLAST conservation search failed: ${j(a.error||`unknown error`)}</div>`;return}this._cachedConservation={header:e,profile:a.conservation_profile,numHits:a.num_hits},this.renderConservationResult(e,a.conservation_profile,a.num_hits)}catch(e){console.error(`Conservation search failed:`,e);let t=this.element?.querySelector(`#conservation-logo-plotly`);t&&(t.innerHTML=``,t.classList.add(`hidden`)),n.innerHTML=`<div class="text-center py-8 text-error font-body-sm">Failed to run conservation search: ${j(e.message||`unknown error`)}</div>`}finally{t.disabled=!this.currentRunId}}}renderConservationResult(e,t,n){let r=this.element.querySelector(`#conservation-result-wrapper`);if(!t||t.length===0){let e=this.element?.querySelector(`#conservation-logo-plotly`);e&&(e.innerHTML=``,e.classList.add(`hidden`)),r.innerHTML=`<div class="text-center py-8 text-error font-body-sm">No conservation profile returned.</div>`;return}let i=``;t.forEach(e=>{let t=e.conservation,n=e.most_common||`-`,r=t==null?`#2f3542`:`rgba(255, 71, 87, ${t.toFixed(2)})`,a=t==null?`No homolog coverage at this position`:`Conservation: ${(t*100).toFixed(1)}% (${e.num_homologs} homologs)`;i+=`<td class="text-center font-mono border border-border-subtle" style="background-color: ${r}; min-width: 22px; height: 24px; font-size: 12px; color: #fff;" title="${j(a)}">${j(n)}</td>`}),r.innerHTML=`
            <div class="font-body-sm text-[11px] text-secondary pb-2">${j(n)} real homolog(s) found via NCBI BLAST</div>
            <table class="text-left border-collapse">
                <tbody>
                    <tr class="border-b border-border-subtle">
                        <td class="sticky left-0 z-20 bg-surface-raised text-primary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm">${j(e)}</td>
                        ${i}
                    </tr>
                </tbody>
            </table>
        `,this.renderConservationLogo(t)}renderConservationLogo(e){let t=this.element.querySelector(`#conservation-logo-plotly`);if(!t||typeof Plotly>`u`)return;let n=e.map(e=>e.position),r=new Set;if(e.forEach(e=>Object.keys(e.residue_counts||{}).forEach(e=>r.add(e))),r.size===0){t.classList.add(`hidden`),t.innerHTML=``;return}let i=Array.from(r).sort((e,t)=>e.localeCompare(t)).map(t=>{let r=e.map(e=>{let n=e.num_homologs||0;return n>0?(e.residue_counts?.[t]||0)/n:0}),i=r.map(e=>e>.08?t:``);return{x:n,y:r,name:t,type:`bar`,marker:{color:nf(t)},text:i,textposition:`inside`,insidetextfont:{color:`#100E0B`,size:10},hovertemplate:`${t}: %{y:.0%}<extra></extra>`}}),a={barmode:`stack`,height:160,margin:{l:40,r:10,t:10,b:30},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`},showlegend:!1,xaxis:{title:`Position`,tickmode:`linear`,dtick:Math.max(1,Math.round(n.length/30))},yaxis:{title:`Frequency`,range:[0,1],tickformat:`.0%`}};t.classList.remove(`hidden`),Plotly.newPlot(t,i,a,{responsive:!0,displayModeBar:!1})}},af=`http://www.w3.org/2000/svg`,of={check_circle:[{tag:`circle`,attrs:{cx:12,cy:12,r:9}},{tag:`polyline`,attrs:{points:`8,12.5 10.5,15 16,9`}}],warning:[{tag:`polygon`,attrs:{points:`12,3 22,20 2,20`}},{tag:`line`,attrs:{x1:12,y1:9,x2:12,y2:14}},{tag:`circle`,attrs:{cx:12,cy:17.3,r:.6,fill:`currentColor`,stroke:`none`}}],info:[{tag:`circle`,attrs:{cx:12,cy:12,r:9}},{tag:`line`,attrs:{x1:12,y1:11,x2:12,y2:16}},{tag:`circle`,attrs:{cx:12,cy:7.5,r:.6,fill:`currentColor`,stroke:`none`}}],military_tech:[{tag:`circle`,attrs:{cx:12,cy:9,r:6}},{tag:`line`,attrs:{x1:9.8,y1:14.5,x2:7.5,y2:21}},{tag:`line`,attrs:{x1:14.2,y1:14.5,x2:16.5,y2:21}}],compare_arrows:[{tag:`line`,attrs:{x1:4,y1:8,x2:18,y2:8}},{tag:`polyline`,attrs:{points:`14,4 18,8 14,12`}},{tag:`line`,attrs:{x1:20,y1:16,x2:6,y2:16}},{tag:`polyline`,attrs:{points:`10,12 6,16 10,20`}}],flag:[{tag:`line`,attrs:{x1:5,y1:3,x2:5,y2:21}},{tag:`path`,attrs:{d:`M5,4 L19,4 L15,8 L19,12 L5,12 Z`}}],medication:[{tag:`rect`,attrs:{x:3,y:8,width:18,height:8,rx:4}},{tag:`line`,attrs:{x1:12,y1:8,x2:12,y2:16}}],biotech:[{tag:`circle`,attrs:{cx:9,cy:12,r:5}},{tag:`circle`,attrs:{cx:15,cy:12,r:5}}],science:[{tag:`circle`,attrs:{cx:7,cy:12,r:4}},{tag:`circle`,attrs:{cx:17,cy:12,r:4}}],group_work:[{tag:`circle`,attrs:{cx:9,cy:9,r:5}},{tag:`circle`,attrs:{cx:15,cy:9,r:5}},{tag:`circle`,attrs:{cx:12,cy:15,r:5}}],verified:[{tag:`path`,attrs:{d:`M12,3 L19,6 L19,12 L12,21 L5,12 L5,6 Z`}},{tag:`polyline`,attrs:{points:`8.5,12 11,14.5 15.5,9`}}],star:[{tag:`polygon`,attrs:{points:`12,3 14.7,9.5 21.5,9.9 16,14.3 17.8,21 12,17.1 6.2,21 8,14.3 2.5,9.9 9.3,9.5`}}],trending_down:[{tag:`polyline`,attrs:{points:`4,7 10,13 14,9 20,17`}},{tag:`polyline`,attrs:{points:`20,10 20,17 13,17`}}],diamond:[{tag:`polygon`,attrs:{points:`12,3 21,12 12,21 3,12`}}]};function sf(e){let t=of[e];if(!t)return null;let n=document.createElementNS(af,`svg`);return n.setAttribute(`viewBox`,`0 0 24 24`),n.setAttribute(`width`,`16`),n.setAttribute(`height`,`16`),n.setAttribute(`fill`,`none`),n.setAttribute(`stroke`,`currentColor`),n.setAttribute(`stroke-width`,`1.8`),n.setAttribute(`stroke-linecap`,`round`),n.setAttribute(`stroke-linejoin`,`round`),t.forEach(({tag:e,attrs:t})=>{let r=document.createElementNS(af,e);Object.entries(t).forEach(([e,t])=>r.setAttribute(e,t)),n.appendChild(r)}),n}function cf(e,t){String(t??``).split(/\*\*(.+?)\*\*/g).forEach((t,n)=>{if(t!==``){if(n%2==1){let n=document.createElement(`strong`);n.textContent=t,e.appendChild(n)}else e.appendChild(document.createTextNode(t))}})}var lf=/^\[\[([a-z0-9_]+)\]\]\s*/;function uf(e){let t=lf.exec(String(e??``));return t?{icon:t[1],text:e.slice(t[0].length)}:{icon:null,text:e??``}}function $(e,t,n=!1){return t?`
        <details ${n?`open`:``} class="group border-b border-border-subtle">
            <summary class="flex items-center gap-1.5 py-2 cursor-pointer select-none font-label-sm text-label-sm text-secondary uppercase tracking-wider list-none [&::-webkit-details-marker]:hidden">
                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                ${j(e)}
            </summary>
            <div class="pb-2 pl-1">${t}</div>
        </details>
    `:``}var df=[{key:`quality`,label:`Quality`,tooltip:`Backbone geometry (Ramachandran) & overall fold similarity (TM-score)`},{key:`rmsf`,label:`RMSF`,tooltip:`Per-residue structural fluctuation across aligned positions`},{key:`rmsd`,label:`RMSD Matrix`,tooltip:`Pairwise 3D structural distance heatmap across all structures`},{key:`phylo`,label:`Phylogeny`,tooltip:`Hierarchical structural similarity tree (dendrogram)`},{key:`insights`,label:`Insights`,tooltip:`Automated plain-English biochemical takeaways`},{key:`annotations`,label:`Annotations`,tooltip:`Protein domains, Gene Ontology (GO) terms & catalytic sites`}],ep=new Set([`Modified residue`,`Disulfide bond`,`Glycosylation`,`Lipidation`,`Cross-link`]),tp=class{element=null;currentRunId=null;heatmapFig=null;treeFig=null;ramachandranStats=null;secondaryStructureStats=null;tmScoreMatrix=null;rmsfValues=[];insights=[];qualityMetrics=null;activeSubTab=`quality`;viewMode=`simple`;structures=[];annotationsCache={};annotationsLoadedForKey=null;annotationsLoading=!1;_annotationsToken=0;interproscanCache={};variantLandscapeCache={};clinicalLandscapeCache={};_mutationBusy=!1;_ddgBusy=!1;constructor(e={}){this.onHighlightResidues=e.onHighlightResidues||(()=>{}),this.onColorSchemeRequest=e.onColorSchemeRequest||null,this.onGoToWorkspace=e.onGoToWorkspace||(()=>{}),this._unsubscribeMode=L(()=>{this._syncBiotechModeVisibility()})}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-analytics-container`,e.innerHTML=`
            <header class="section-head flex flex-wrap justify-between items-center gap-4">
                <div>
                    <span class="eyebrow">Fig. — Structural Analytics</span>
                    <h2 class="section-title">Quality, fluctuation &amp; phylogeny</h2>
                </div>
                <div id="analytics-viewmode-toggle" class="flex items-center gap-1 bg-surface-raised border border-border p-1 rounded-md shrink-0">
                    <button id="viewmode-btn-simple" data-mode="simple" aria-pressed="${this.viewMode===`simple`}" class="px-3 py-1 rounded-md font-label-sm text-label-sm transition-colors ${this.viewMode===`simple`?`bg-surface text-primary shadow-xs font-semibold`:`text-secondary hover:text-primary`}" title="Simple Overview: collapses optional Deep Dive panels so summaries and primary charts stay prominent">Simple Overview</button>
                    <button id="viewmode-btn-deep" data-mode="deep" aria-pressed="${this.viewMode===`deep`}" class="px-3 py-1 rounded-md font-label-sm text-label-sm transition-colors ${this.viewMode===`deep`?`bg-surface text-primary shadow-xs font-semibold`:`text-secondary hover:text-primary`}" title="Deep Dive: expands PAE, flexibility, contact map, difference-distance, and mutation analysis panels">Deep Dive</button>
                </div>
            </header>
            <div class="section-body flex flex-col gap-6">
                <div id="analytics-verdict-banner" class="hidden flex-col gap-2 p-4 rounded-lg bg-surface-raised border border-border-subtle"></div>

                <!-- Sub-tab strip -->
                <div id="analytics-subtab-strip" role="tablist" class="flex flex-wrap gap-1 border border-border rounded-md p-1 shrink-0">
                    ${df.map(e=>`
                        <button data-subtab="${e.key}" id="analytics-subtab-tab-${e.key}" role="tab" aria-controls="analytics-subtab-panel-${e.key}" title="${e.tooltip}" class="analytics-subtab-btn flex-1 min-w-[84px] py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors" aria-selected="${e.key===`quality`}" tabindex="${e.key===`quality`?`0`:`-1`}">${e.label}</button>
                    `).join(``)}
                </div>

                <!-- Ramachandran / Quality Report -->
                <div data-panel="quality" class="flex flex-col gap-4 shrink-0">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div class="stat-row stat-primary">
                            <span class="stat-key">${M(`ramachandran`,`Ramachandran score`)}</span>
                            <span id="ramachandran-score" class="stat-value">--</span>
                        </div>
                        <div class="stat-row">
                            <span class="stat-key">Outlier residues</span>
                            <span id="ramachandran-outliers" class="stat-value">--</span>
                        </div>
                    </div>
                    <div id="ramachandran-outliers-list-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">Top outliers</span>
                        <div id="ramachandran-outliers-list" class="flex flex-wrap gap-1.5">
                            <!-- Outlier chips -->
                        </div>
                    </div>
                    <div id="quality-metrics-table-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">${M(`tmScore`,`Alignment quality (TM-score / GDT-TS)`)}</span>
                        <table class="w-full font-body-sm text-body-sm">
                            <thead>
                                <tr class="text-secondary text-left border-b border-border-subtle">
                                    <th class="font-normal py-1">Structure</th>
                                    <th class="font-normal py-1">TM-score</th>
                                    <th class="font-normal py-1">GDT-TS</th>
                                </tr>
                            </thead>
                            <tbody id="quality-metrics-table-body"></tbody>
                        </table>
                    </div>
                    <div id="secondary-structure-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">Secondary structure (backbone-torsion approximation, not DSSP)</span>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div class="stat-row"><span class="stat-key">Helix</span><span id="ss-helix-percent" class="stat-value">--</span></div>
                            <div class="stat-row"><span class="stat-key">Sheet</span><span id="ss-sheet-percent" class="stat-value">--</span></div>
                            <div class="stat-row"><span class="stat-key">Coil</span><span id="ss-coil-percent" class="stat-value">--</span></div>
                        </div>
                    </div>
                    <div id="pairwise-tm-score-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">${M(`tmScore`,`Pairwise TM-score`)}</span>
                        <table class="w-full font-body-sm text-body-sm">
                            <thead>
                                <tr class="text-secondary text-left border-b border-border-subtle">
                                    <th class="font-normal py-1">Pair</th>
                                    <th class="font-normal py-1">TM-score</th>
                                </tr>
                            </thead>
                            <tbody id="pairwise-tm-score-table-body"></tbody>
                        </table>
                    </div>
                    <details id="analytics-pae-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Predicted aligned error (AlphaFold structures only - AlphaFold's own confidence in each residue pair's relative position, lower is better)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="pae-pdb-select" aria-label="Structure for PAE view" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="pae-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="pae-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select an AlphaFold structure and load to view its per-residue-pair confidence.
                                </div>
                            </div>
                        </div>
                    </details>
                    <details id="analytics-flexibility-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Predicted flexibility (Gaussian Network Model - a computational prediction from geometry alone, not a measurement)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="flexibility-pdb-select" aria-label="Structure for predicted flexibility view" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="flexibility-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="flexibility-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select a structure and load to view its predicted per-residue flexibility.
                                </div>
                            </div>
                        </div>
                    </details>
                </div>

                <!-- Residue Fluctuation (Plotly Line Chart) -->
                <div data-panel="rmsf" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px]">
                    <div id="rmsf-plotly-chart" class="w-full h-[280px]">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display interactive RMSF chart.
                        </div>
                    </div>
                </div>

                <!-- Pairwise RMSD Matrix (Plotly Heatmap) -->
                <div data-panel="rmsd" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px] flex flex-col gap-4">
                    <div id="rmsd-plotly-heatmap" class="w-full h-[280px]">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display interactive heatmap.
                        </div>
                    </div>

                    <details id="analytics-contact-map-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Contact map (CA-CA, 8&Aring; default)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="contact-map-pdb-select" aria-label="Structure for contact map" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="contact-map-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="contact-map-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select a structure and load to view its contact map.
                                </div>
                            </div>
                        </div>
                    </details>

                    <details id="analytics-diff-distance-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Difference-distance matrix
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="diff-distance-pdb-a-select" aria-label="First structure to compare distances between" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <select id="diff-distance-pdb-b-select" aria-label="Second structure to compare distances between" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="diff-distance-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="diff-distance-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select two structures and load to view their difference-distance matrix.
                                </div>
                            </div>
                        </div>
                    </details>
                </div>

                <!-- Phylogenetic Tree (Plotly Dendrogram) -->
                <div data-panel="phylo" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px]">
                    <div id="phylo-plotly-tree" class="w-full h-[280px]">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display interactive dendrogram.
                        </div>
                    </div>
                </div>

                <!-- Automated Insights (plain-language summary bullets) -->
                <div data-panel="insights" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px] flex flex-col gap-4">
                    <ul id="analytics-insights-list" class="flex flex-col gap-2"></ul>
                    <div id="analytics-insights-empty" class="flex items-center justify-center h-full text-secondary font-body-sm">
                        Run alignment to display automated insights.
                    </div>

                    <div class="flex flex-col gap-2 border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">Describe the difference between two structures</span>
                        <div class="flex gap-2 items-center">
                            <select id="diff-narrative-pdb-a-select" aria-label="First structure for narrative diff" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                <option value="">Select a structure</option>
                            </select>
                            <select id="diff-narrative-pdb-b-select" aria-label="Second structure for narrative diff" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                <option value="">Select a structure</option>
                            </select>
                            <button id="diff-narrative-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Describe</button>
                        </div>
                        <p id="diff-narrative-text" class="font-body-sm text-body-sm text-secondary">
                            Select two structures above to get a plain-English summary of how they differ.
                        </p>
                    </div>
                </div>

                <!-- Functional Annotation (InterPro domains / GO terms / Reactome pathways) -->
                <div data-panel="annotations" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px] flex flex-col gap-4">
                    <div class="flex items-center justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Functional annotation</span>
                        <select id="annotations-structure-select" aria-label="Structure to show functional annotation for" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[160px]"></select>
                    </div>
                    <div id="annotations-content" class="flex flex-col gap-3">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display functional annotation.
                        </div>
                    </div>
                    <div id="annotations-shared-section" class="hidden flex-col gap-3 pt-3 border-t border-border-subtle">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Shared across all structures</span>
                        <div id="annotations-shared-content"></div>
                    </div>

                    <details id="analytics-mutation-disclosure" data-deep-dive-section class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Map a mutation
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <span class="font-body-sm text-body-sm text-secondary">Resolve a clinical variant ID (<span class="font-mono text-primary">rs334</span>, <span class="font-mono text-primary">p.Glu6Val</span>, <span class="font-mono text-primary">E6V</span>) or enter a structure residue &amp; mutant amino acid directly:</span>
                            <div class="flex items-end gap-2 flex-wrap pb-2 border-b border-border-subtle">
                                <label class="flex flex-col gap-1 flex-1 min-w-[180px] max-w-[280px]">
                                    <span class="font-label-sm text-label-sm text-secondary">Clinical Variant / rsID / HGVS</span>
                                    <input id="mutation-smart-query-input" type="text" placeholder="e.g. rs334, p.Glu6Val, E6V" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono" />
                                </label>
                                <button id="mutation-smart-resolve-btn" type="button" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Resolve Variant</button>
                            </div>
                            <div class="flex items-end gap-2 flex-wrap">
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Residue #</span>
                                    <input id="mutation-resi-input" type="number" min="1" class="w-24 bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono" />
                                </label>
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Mutant residue</span>
                                    <input id="mutation-mutant-input" type="text" maxlength="1" class="w-16 bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono uppercase" />
                                </label>
                                <button id="mutation-map-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Map</button>
                                <button id="mutation-ddg-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Predict stability impact</button>
                            </div>
                            <div id="mutation-impact-result" class="font-body-sm text-body-sm text-secondary flex flex-col gap-1"></div>
                            <div id="mutation-ddg-result" class="font-body-sm text-body-sm text-secondary flex flex-col gap-1"></div>
                        </div>
                    </details>

                    <details id="analytics-variant-landscape-disclosure" data-deep-dive-section data-biotech-panel class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Clinical variant hotspot map (ClinVar)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Biotech</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                                <span class="font-body-sm text-body-sm text-secondary">Aggregates all documented human Pathogenic, VUS, and Benign variants across the selected protein and projects them onto 3D coordinates.</span>
                                <button id="variant-landscape-load-btn" type="button" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm shrink-0">Load Hotspot Map</button>
                            </div>
                            <div id="variant-landscape-content" class="flex flex-col gap-2 font-body-sm text-body-sm text-secondary"></div>
                        </div>
                    </details>

                    <details id="analytics-clinical-disclosure" data-deep-dive-section data-biotech-panel class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Therapeutic drugs &amp; clinical trials
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Biotech</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                                <span class="font-body-sm text-body-sm text-secondary">Queries Open Targets v4 clinical candidates, openFDA drug labels, and active ClinicalTrials.gov studies for this target.</span>
                                <button id="clinical-landscape-load-btn" type="button" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm shrink-0">Load Clinical Data</button>
                            </div>
                            <div id="clinical-landscape-content" class="flex flex-col gap-2 font-body-sm text-body-sm text-secondary"></div>
                        </div>
                    </details>
                </div>
            </div>
        `,this.element=e,this.setupViewModeToggle(),this.setupSubTabs(),this.setupAnnotationsPicker(),this.setupContactMapControls(),this.setupPaeControls(),this.setupFlexibilityControls(),this.setupDiffNarrativeControls(),this.setupDisclosureResizeListeners(),this.syncDeepDiveSections(),this._syncBiotechModeVisibility(),this.renderVisuals(),e}_syncBiotechModeVisibility(){if(!this.element)return;let e=I()===`explorer`;this.element.querySelectorAll(`[data-biotech-panel]`).forEach(t=>{t.classList.toggle(`hidden`,e)})}setupDisclosureResizeListeners(){this.element&&Object.entries({"analytics-pae-disclosure":`pae-plotly`,"analytics-flexibility-disclosure":`flexibility-plotly`,"analytics-contact-map-disclosure":`contact-map-plotly`,"analytics-diff-distance-disclosure":`diff-distance-plotly`}).forEach(([e,t])=>{let n=this.element.querySelector(`#${e}`);n?.addEventListener(`toggle`,()=>{if(!n.open||typeof Plotly>`u`)return;let e=this.element?.querySelector(`#${t}`);e?.data&&Plotly.Plots.resize(e)})})}syncDeepDiveSections(){let e=this.viewMode===`deep`;this.element?.querySelectorAll(`details[data-deep-dive-section]`).forEach(t=>{t.open=e})}setupViewModeToggle(){let e=this.element.querySelector(`#viewmode-btn-simple`),t=this.element.querySelector(`#viewmode-btn-deep`);e?.addEventListener(`click`,()=>this.setViewMode(`simple`)),t?.addEventListener(`click`,()=>this.setViewMode(`deep`))}_updateViewModeButtonUI(e,t){e&&(e.setAttribute(`aria-pressed`,String(t)),e.className=`px-3 py-1 rounded-md font-label-sm text-label-sm transition-colors ${t?`bg-surface text-primary shadow-xs font-semibold`:`text-secondary hover:text-primary`}`)}setViewMode(e){this.viewMode=e,this._updateViewModeButtonUI(this.element?.querySelector(`#viewmode-btn-simple`),e===`simple`),this._updateViewModeButtonUI(this.element?.querySelector(`#viewmode-btn-deep`),e===`deep`),this.syncDeepDiveSections()}setupDiffNarrativeControls(){this.element.querySelector(`#diff-narrative-load-btn`).addEventListener(`click`,()=>this.describeStructureDiff()),[`#diff-narrative-pdb-a-select`,`#diff-narrative-pdb-b-select`].forEach(e=>{this.element.querySelector(e).addEventListener(`change`,()=>{this.updateDiffNarrativeButtonState()})})}updateDiffNarrativeButtonState(){if(!this.element)return;let e=this.element.querySelector(`#diff-narrative-pdb-a-select`)?.value,t=this.element.querySelector(`#diff-narrative-pdb-b-select`)?.value,n=this.element.querySelector(`#diff-narrative-load-btn`);n&&(n.disabled=!this.currentRunId||!e||!t||e===t)}setupContactMapControls(){this.element.querySelector(`#contact-map-load-btn`).addEventListener(`click`,()=>{this.loadContactMap()}),this.element.querySelector(`#diff-distance-load-btn`).addEventListener(`click`,()=>{this.loadDifferenceDistance()}),[`#contact-map-pdb-select`,`#diff-distance-pdb-a-select`,`#diff-distance-pdb-b-select`].forEach(e=>{this.element.querySelector(e).addEventListener(`change`,()=>this.updateContactMapButtonStates())})}setupPaeControls(){this.element.querySelector(`#pae-load-btn`).addEventListener(`click`,()=>{this.loadPae()}),this.element.querySelector(`#pae-pdb-select`).addEventListener(`change`,e=>{this.element.querySelector(`#pae-load-btn`).disabled=!e.target.value})}setupFlexibilityControls(){this.element.querySelector(`#flexibility-load-btn`).addEventListener(`click`,()=>{this.loadFlexibility()}),this.element.querySelector(`#flexibility-pdb-select`).addEventListener(`change`,e=>{this.element.querySelector(`#flexibility-load-btn`).disabled=!e.target.value})}setupSubTabs(){this.element.querySelectorAll(`.analytics-subtab-btn`).forEach(e=>{e.addEventListener(`click`,()=>this.switchSubTab(e.dataset.subtab))}),df.forEach(e=>{let t=this.element.querySelector(`[data-panel="${e.key}"]`);t&&(t.id=`analytics-subtab-panel-${e.key}`,t.setAttribute(`role`,`tabpanel`),t.setAttribute(`aria-labelledby`,`analytics-subtab-tab-${e.key}`))}),na(this.element.querySelector(`#analytics-subtab-strip`),`.analytics-subtab-btn`,e=>this.switchSubTab(e.dataset.subtab)),this.updateSubTabView()}setupAnnotationsPicker(){this.element.querySelector(`#annotations-structure-select`).addEventListener(`change`,()=>{this.renderAnnotationsPanel(),this._refreshCachedBiotechPanels()}),this.element.querySelector(`#mutation-map-btn`).addEventListener(`click`,()=>{this.loadMutationImpact()}),this.element.querySelector(`#mutation-ddg-btn`).addEventListener(`click`,()=>{this.loadDdgStability()});let e=this.element.querySelector(`#mutation-smart-resolve-btn`),t=this.element.querySelector(`#mutation-smart-query-input`);e?.addEventListener(`click`,()=>{this.loadSmartVariantImpact()}),t?.addEventListener(`keydown`,e=>{e.key===`Enter`&&(e.preventDefault(),this.loadSmartVariantImpact())}),this.element.querySelector(`#variant-landscape-load-btn`)?.addEventListener(`click`,()=>{this.loadVariantLandscape()}),this.element.querySelector(`#clinical-landscape-load-btn`)?.addEventListener(`click`,()=>{this.loadClinicalLandscape()})}switchSubTab(e){this.activeSubTab=e,this.updateSubTabView();let t={rmsf:`rmsf-plotly-chart`,rmsd:`rmsd-plotly-heatmap`,phylo:`phylo-plotly-tree`}[e];if(t&&typeof Plotly<`u`){let e=this.element.querySelector(`#${t}`);e?.data&&Plotly.Plots.resize(e)}e===`annotations`&&this.structures.length>0&&this.annotationsLoadedForKey!==this._structuresKey()&&this.loadAllAnnotations()}updateSubTabView(){this.element.querySelectorAll(`.analytics-subtab-btn`).forEach(e=>{let t=e.dataset.subtab===this.activeSubTab;e.className=`analytics-subtab-btn flex-1 min-w-[84px] py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors ${t?`bg-accent-muted text-accent`:`text-secondary hover:text-primary`}`,e.setAttribute(`aria-selected`,String(t)),e.tabIndex=t?0:-1}),this.element.querySelectorAll(`[data-panel]`).forEach(e=>{e.classList.toggle(`hidden`,e.dataset.panel!==this.activeSubTab)})}_structuresKey(e=this.structures){return(e||[]).map(e=>`${e.pdbId}:${e.chain||``}`).join(`|`)}_resetDeepDivePanels(){if(!this.element)return;let e=(e,t)=>{let n=this.element.querySelector(e);n&&(n.className=`w-full min-h-[36px]`,n.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">${j(t)}</div>`)};e(`#pae-plotly`,`Select an AlphaFold structure and load to view its per-residue-pair confidence.`),e(`#flexibility-plotly`,`Select a structure and load to view its predicted per-residue flexibility.`),e(`#contact-map-plotly`,`Select a structure and load to view its contact map.`),e(`#diff-distance-plotly`,`Select two structures and load to view their difference-distance matrix.`);let t=this.element.querySelector(`#diff-narrative-text`);t&&(t.textContent=`Select two structures above to get a plain-English summary of how they differ.`);let n=this.element.querySelector(`#mutation-impact-result`);n&&(n.innerHTML=``);let r=this.element.querySelector(`#mutation-ddg-result`);r&&(r.innerHTML=``);let i=this.element.querySelector(`#variant-landscape-content`);i&&(i.innerHTML=``);let a=this.element.querySelector(`#clinical-landscape-content`);a&&(a.innerHTML=``)}updateResults(e,t,n,r,i,a,o){let s=o||[],c=this._structuresKey(s)!==this._structuresKey(),l=(e||null)!==(this.currentRunId||null);c&&(this.annotationsCache={},this.annotationsLoadedForKey=null,this.interproscanCache={},this.variantLandscapeCache={},this.clinicalLandscapeCache={},this.annotationsLoading=!1,this._annotationsToken+=1),this.currentRunId=e,this.heatmapFig=t?.heatmap??null,this.treeFig=t?.tree??null,this.ramachandranStats=n?.ramachandran??null,this.secondaryStructureStats=n?.secondaryStructure??null,this.tmScoreMatrix=n?.tmScoreMatrix??null,this.rmsfValues=r||[],this.insights=i||[],this.qualityMetrics=a||null,this.structures=s,(c||l)&&this._resetDeepDivePanels(),this.renderVisuals()}async loadAllAnnotations(){if(!this.element||this.structures.length===0)return;let e=this._structuresKey();if(this.annotationsLoading&&this.annotationsLoadedForKey===e)return;let t=++this._annotationsToken;this.annotationsLoading=!0,this.renderAnnotationsPanel();try{let n=await Promise.all(this.structures.map(async({pdbId:e,chain:t})=>{try{return[e,(await tr(e,t)).annotation]}catch(t){return console.error(`Failed to load annotation for ${e}:`,t),[e,null]}}));if(t!==this._annotationsToken||e!==this._structuresKey())return;this.annotationsCache=Object.fromEntries(n),this.annotationsLoadedForKey=e,this.populateAnnotationsPicker()}finally{t===this._annotationsToken&&(this.annotationsLoading=!1,this.renderAnnotationsPanel())}}populateAnnotationsPicker(){let e=this.element.querySelector(`#annotations-structure-select`),t=e.value;e.innerHTML=``,this.structures.forEach(({pdbId:t})=>{let n=document.createElement(`option`);n.value=t,n.textContent=t,e.appendChild(n)}),this.structures.some(e=>e.pdbId===t)&&(e.value=t)}renderAnnotationsPanel(){if(!this.element)return;let e=this.element.querySelector(`#annotations-content`),t=this.element.querySelector(`#annotations-shared-section`),n=this.element.querySelector(`#annotations-shared-content`);if(this.structures.length===0){e.innerHTML=``;let n=document.createElement(`div`);n.className=`flex flex-col items-center justify-center gap-2 h-full text-secondary font-body-sm`;let r=document.createElement(`span`);r.textContent=`Add a structure in the Workspace tab to display functional annotation.`,n.appendChild(r);let i=document.createElement(`button`);i.type=`button`,i.className=`font-label-sm text-label-sm text-accent hover:underline`,i.textContent=`Go to Workspace`,i.addEventListener(`click`,()=>this.onGoToWorkspace()),n.appendChild(i),e.appendChild(n),t.classList.add(`hidden`),t.classList.remove(`flex`);return}if(this.annotationsLoading){e.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm"><span class="animate-spin material-symbols-outlined text-[18px]">sync</span> Resolving functional annotation…</div>`,t.classList.add(`hidden`),t.classList.remove(`flex`);return}let r=this.element.querySelector(`#annotations-structure-select`).value||this.structures[0]?.pdbId,i=this.annotationsCache[r];if(!i)e.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Switch to this tab to load functional annotation.</div>`;else if(!i.accession){let t=j(r),n=this.interproscanCache[r];e.innerHTML=`
                <div class="font-body-sm text-secondary py-4">No UniProt accession could be resolved for ${t} - no functional annotation available that way.</div>
                <div class="flex flex-col gap-2 border-t border-border-subtle pt-4">
                    <span class="font-body-sm text-body-sm text-secondary">Annotate directly from this structure's own sequence instead (InterProScan5) - the one path that works without a UniProt accession.</span>
                    <div class="flex items-center gap-3">
                        <button id="interproscan-annotate-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Annotate from sequence</button>
                        <span id="interproscan-feedback" class="font-body-sm text-[11px] text-secondary">${n?j(n.feedbackText):``}</span>
                    </div>
                    <div id="interproscan-result" class="flex flex-col gap-3">${n?`${q(n.domains)}${J(n.goTerms)}`:``}</div>
                </div>
            `;let i=e.querySelector(`#interproscan-annotate-btn`);i&&i.addEventListener(`click`,()=>{this.loadInterproscanAnnotation(r)})}else if(!i.domains?.length&&!i.go_terms?.length&&!i.reactome_pathways?.length&&!i.kegg_pathways?.length&&!i.uniprot_features?.length&&!i.catalytic_sites?.length&&!i.function_summary&&!i.tissue_expression&&!i.orthologs&&!i.disprot_regions?.length&&!i.intact_partners?.length&&!i.rhea_reactions?.length&&!i.tractability)e.innerHTML=`<div class="font-body-sm text-secondary py-4">Resolved to UniProt ${j(i.accession)}, but no curated domains, GO terms, pathways, or sequence features were found.</div>`;else{let t=i.uniprot_features||[],n=t.filter(e=>ep.has(e.type)),r=t.filter(e=>!ep.has(e.type)),a=$(`Function summary`,al(i.function_summary),!0),o=$(`Domains / families`,q(i.domains,``),!0),s=$(`GO terms`,J(i.go_terms,``),!1),c=$(`PTM sites`,dc(n,``,`ptm-highlight-btn`),!1),l=$(`UniProt features`,dc(r,``,`feature-highlight-btn`),!1),u=$(`Catalytic sites (M-CSA)`,tl(i.catalytic_sites,``),!1),d=$(`Tissue expression (Human Protein Atlas)`,this.renderTissueExpression(i.tissue_expression),!1),f=$(`Orthologs (OrthoDB)`,this.renderOrthologs(i.orthologs),!1),p=$(`Curated disordered regions (DisProt)`,this.renderDisprotRegions(i.disprot_regions),!1),m=$(`Curated interaction partners (IntAct)`,this.renderIntactPartners(i.intact_partners),!1),h=$(`Druggability (Open Targets)`,this.renderTractability(i.tractability),!1),g=$(`Reactome pathways`,this.renderReactomePathways(i.reactome_pathways),!1),_=$(`KEGG pathways`,this.renderKeggPathways(i.kegg_pathways),!1),v=$(`Catalyzed reactions (Rhea)`,this.renderRheaReactions(i.rhea_reactions),!1);e.innerHTML=`
                <div class="font-body-sm text-secondary pb-1">Resolved to UniProt <span class="font-mono text-primary">${j(i.accession)}</span></div>
                ${a}
                ${o}
                ${s}
                ${c}
                ${l}
                ${u}
                ${d}
                ${f}
                ${p}
                ${m}
                ${h}
                ${g}
                ${_}
                ${v}
            `,e.querySelectorAll(`.domain-highlight-btn`).forEach(e=>{let t=i.domains[Number(e.dataset.domainIndex)];t?.highlight_chains&&e.addEventListener(`click`,()=>this.onHighlightResidues(t.highlight_chains))}),e.querySelectorAll(`.ptm-highlight-btn`).forEach(e=>{let t=n[Number(e.dataset.featureIndex)];t?.highlight_chains&&e.addEventListener(`click`,()=>this.onHighlightResidues(t.highlight_chains))}),e.querySelectorAll(`.feature-highlight-btn`).forEach(e=>{let t=r[Number(e.dataset.featureIndex)];t?.highlight_chains&&e.addEventListener(`click`,()=>this.onHighlightResidues(t.highlight_chains))}),e.querySelectorAll(`.feature-show-all-btn`).forEach(t=>{t.addEventListener(`click`,()=>{let n=t.dataset.featureOverflowGroup;e.querySelectorAll(`.feature-overflow-row[data-feature-overflow-group="${n}"]`).forEach(e=>e.classList.remove(`hidden`)),t.remove()})})}this.renderSharedAnnotations(t,n)}_validateMutationInputs(e){let t=this.element.querySelector(`#annotations-structure-select`)?.value||this.structures[0]?.pdbId,n=this.structures.find(e=>e.pdbId===t)?.chain,r=this.element.querySelector(`#mutation-resi-input`)?.value?.trim()||``,i=Number.parseInt(r,10),a=(this.element.querySelector(`#mutation-mutant-input`)?.value||``).trim().toUpperCase();return!t||!n?(e.textContent=`Select a structure with a resolved chain first.`,null):!/^\d+$/.test(r)||!Number.isInteger(i)||i<1?(e.textContent=`Enter a positive integer residue number (1 or greater).`,null):/^[ACDEFGHIKLMNPQRSTVWY]$/.test(a)?{pdbId:t,chain:n,resi:i,mutant:a}:(e.textContent=`Enter a single standard 1-letter mutant amino acid (e.g. V, K, D).`,null)}async loadMutationImpact(){if(this._mutationBusy)return;let e=this.element.querySelector(`#mutation-impact-result`),t=this.element.querySelector(`#mutation-map-btn`),n=this._validateMutationInputs(e);if(n){this._mutationBusy=!0,t&&(t.disabled=!0),e.textContent=`Mapping mutation…`;try{let e=await nr(n.pdbId,n.chain,n.resi,n.mutant);this.renderMutationImpact(e)}catch(t){console.error(`Failed to map mutation:`,t),e.textContent=t?.message||`Failed to map this mutation.`}finally{this._mutationBusy=!1,t&&(t.disabled=!1)}}}renderMutationImpact(e){let t=this.element.querySelector(`#mutation-impact-result`);if(t.innerHTML=``,e.resolution_note){let n=document.createElement(`div`);n.dataset.field=`variant-resolution-note`,n.className=`px-2.5 py-1 rounded bg-accent-muted/40 border border-accent/30 font-mono text-[11px] text-accent`,n.textContent=e.resolution_note,t.appendChild(n)}let n=document.createElement(`div`);n.className=`flex flex-wrap items-center justify-between gap-2`;let r=document.createElement(`div`);r.className=`text-primary font-semibold`,r.textContent=`UniProt ${e.accession??`--`} position ${e.uniprot_position??`--`}: ${e.wildtype_residue??`?`} → ${e.mutant_residue}`,n.appendChild(r);let i=String(e.clinvar?.clinical_significance||``).toLowerCase(),a=String(e.alphamissense?.class||``).toLowerCase(),o=e.gnomad?.revel_score,s=document.createElement(`span`);s.dataset.field=`clinical-consensus-badge`,i.includes(`pathogenic`)&&!i.includes(`benign`)&&!i.includes(`conflicting`)||a.includes(`pathogenic`)||typeof o==`number`&&o>=.5?(s.className=`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold bg-error/15 text-error border-error/30`,s.textContent=`High Pathogenicity Risk`):i.includes(`benign`)||a.includes(`benign`)||typeof o==`number`&&o<.25?(s.className=`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold bg-success/15 text-success border-success/30`,s.textContent=`Likely Benign / Tolerated`):(s.className=`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold bg-warning/15 text-warning border-warning/30`,s.textContent=`Uncertain Significance (VUS)`),n.appendChild(s),t.appendChild(n);let c=document.createElement(`div`);c.textContent=e.clinvar?`ClinVar: ${e.clinvar.clinical_significance} (${e.clinvar.review_status})`:`No matching ClinVar record found.`,t.appendChild(c);let l=document.createElement(`div`);l.textContent=e.alphamissense?`AlphaMissense: ${e.alphamissense.pathogenicity.toFixed(3)} (${e.alphamissense.class})`:`No AlphaMissense score available for this substitution.`,t.appendChild(l);let u=document.createElement(`div`);if(e.gnomad&&(e.gnomad.af_exome!=null||e.gnomad.af_genome!=null)){let t=[];e.gnomad.af_exome!=null&&t.push(`exome ${(e.gnomad.af_exome*100).toPrecision(3)}%`),e.gnomad.af_genome!=null&&t.push(`genome ${(e.gnomad.af_genome*100).toPrecision(3)}%`),u.textContent=`gnomAD population frequency: ${t.join(`, `)}`}else u.textContent=`No gnomAD population frequency data found for this substitution.`;t.appendChild(u);let d=document.createElement(`div`);if(d.textContent=e.gnomad?.revel_score==null?`No REVEL score available for this substitution.`:`REVEL pathogenicity: ${e.gnomad.revel_score.toFixed(3)}`,t.appendChild(d),e.known_uniprot_variant){let n=document.createElement(`div`);n.textContent=`Known UniProt variant at this position: ${e.known_uniprot_variant.description||`(no description)`}`,t.appendChild(n)}if(e.highlight_chains){let n=document.createElement(`button`);n.type=`button`,n.className=`font-label-sm text-label-sm text-accent hover:underline text-left`,n.textContent=`Highlight in 3D`,n.setAttribute(`aria-label`,`Highlight mutated position ${e.uniprot_position??``} in 3D viewer`.trim()),n.addEventListener(`click`,()=>this.onHighlightResidues(e.highlight_chains)),t.appendChild(n)}}async loadDdgStability(){if(this._ddgBusy)return;let e=this.element.querySelector(`#mutation-ddg-result`),t=this.element.querySelector(`#mutation-ddg-btn`),n=this._validateMutationInputs(e);if(n){this._ddgBusy=!0,t&&(t.disabled=!0),e.textContent=`Predicting stability impact (this can take a minute)…`;try{let t=await D((await ne(n.pdbId,n.chain,n.resi,n.mutant)).job_id,{intervalMs:1e4});if(t.status===`failed`){e.textContent=t.error||`Failed to predict stability impact.`;return}this.renderDdgStability(t.prediction)}catch(t){console.error(`Failed to predict stability impact:`,t),e.textContent=t?.message||`Failed to predict stability impact.`}finally{this._ddgBusy=!1,t&&(t.disabled=!1)}}}renderDdgStability(e){let t=this.element.querySelector(`#mutation-ddg-result`),n=e?.prediction;if(typeof n!=`number`){t.textContent=`DDMut did not return a usable prediction.`;return}let r=n>=0?`stabilizing`:`destabilizing`;t.textContent=`Predicted stability change (DDMut): ${n>=0?`+`:``}${n.toFixed(2)} kcal/mol (${r})`}_selectedAnnotationStructure(){let e=this.element?.querySelector(`#annotations-structure-select`)?.value||this.structures[0]?.pdbId;return this.structures.find(t=>t.pdbId===e)||null}async loadSmartVariantImpact(){if(this._mutationBusy)return;let e=this.element.querySelector(`#mutation-impact-result`),t=this.element.querySelector(`#mutation-smart-resolve-btn`),n=(this.element.querySelector(`#mutation-smart-query-input`)?.value||``).trim(),r=this._selectedAnnotationStructure();if(!r?.pdbId||!r?.chain)e.textContent=`Select a structure with a resolved chain first.`;else if(!n)e.textContent=`Enter a clinical variant such as rs334, p.Glu6Val, or E6V.`;else{this._mutationBusy=!0,t&&(t.disabled=!0),e.textContent=`Resolving ${n}…`;try{let e=await rr(r.pdbId,r.chain,n),t=this.element.querySelector(`#mutation-resi-input`),i=this.element.querySelector(`#mutation-mutant-input`);t&&e.resi!=null&&(t.value=String(e.resi)),i&&e.mutant_residue&&(i.value=e.mutant_residue),this.renderMutationImpact(e)}catch(t){console.error(`Failed to resolve variant query:`,t),e.textContent=t?.message||`Failed to resolve this variant.`}finally{this._mutationBusy=!1,t&&(t.disabled=!1)}}}_refreshCachedBiotechPanels(){let e=this._selectedAnnotationStructure(),t=this.element?.querySelector(`#variant-landscape-content`),n=this.element?.querySelector(`#clinical-landscape-content`);if(!e)return;let r=`${e.pdbId}:${e.chain||``}`;t&&(this.variantLandscapeCache[r]?rd(t,this.variantLandscapeCache[r],{chain:e.chain,onHighlightResidues:this.onHighlightResidues,onColorAllVariants:this.onColorSchemeRequest}):t.innerHTML=``),n&&(this.clinicalLandscapeCache[r]?od(n,this.clinicalLandscapeCache[r]):n.innerHTML=``)}async loadVariantLandscape(){let e=this._selectedAnnotationStructure(),t=this.element?.querySelector(`#variant-landscape-content`),n=this.element?.querySelector(`#variant-landscape-load-btn`);if(!t)return;if(!e?.pdbId){t.textContent=`Add a structure in the Workspace tab first.`;return}let r=`${e.pdbId}:${e.chain||``}`;n&&(n.disabled=!0),t.textContent=`Loading whole-protein ClinVar variant landscape…`;try{let n=await ir(e.pdbId,e.chain);this.variantLandscapeCache[r]=n.variants,rd(t,n.variants,{chain:e.chain,onHighlightResidues:this.onHighlightResidues,onColorAllVariants:this.onColorSchemeRequest})}catch(e){console.error(`Failed to load variant landscape:`,e),t.textContent=e?.message||`Failed to load variant landscape.`}finally{n&&(n.disabled=!1)}}async loadClinicalLandscape(){let e=this._selectedAnnotationStructure(),t=this.element?.querySelector(`#clinical-landscape-content`),n=this.element?.querySelector(`#clinical-landscape-load-btn`);if(!t)return;if(!e?.pdbId){t.textContent=`Add a structure in the Workspace tab first.`;return}let r=`${e.pdbId}:${e.chain||``}`;n&&(n.disabled=!0),t.textContent=`Querying Open Targets, openFDA, and ClinicalTrials.gov…`;try{let n=await ar(e.pdbId,e.chain);this.clinicalLandscapeCache[r]=n.landscape,od(t,n.landscape)}catch(e){console.error(`Failed to load clinical landscape:`,e),t.textContent=e?.message||`Failed to load clinical trials and drug data.`}finally{n&&(n.disabled=!1)}}async loadInterproscanAnnotation(e){let t=this.element.querySelector(`#interproscan-feedback`),n=this.element.querySelector(`#interproscan-result`),r=this.element.querySelector(`#interproscan-annotate-btn`);if(!t||!n)return;let i=this.structures.find(t=>t.pdbId===e);r.disabled=!0,t.textContent=`Submitting to InterProScan5…`,n.innerHTML=``;try{let r=await ie(e,i?.chain,this.currentRunId);t.textContent=`Running InterProScan5 (this can take a minute or two)…`;let a=await D(r.job_id,{intervalMs:1e4});if(a.status===`failed`){t.textContent=a.error||`InterProScan5 annotation failed.`;return}let o=a.domains||[],s=a.go_terms||[],c=o.length>0||s.length>0?`Found ${o.length} domain(s), ${s.length} GO term(s).`:`No domains or GO terms found for this sequence.`;this.structures.some(t=>t.pdbId===e)&&(this.interproscanCache[e]={feedbackText:c,domains:o,goTerms:s}),t.textContent=c,n.innerHTML=`${q(o)}${J(s)}`}catch(e){console.error(`InterProScan5 annotation failed:`,e),t.textContent=e.message||`InterProScan5 annotation failed.`}finally{r.disabled=!1}}renderReactomePathways(e){return this._renderPathwayList(e)}renderKeggPathways(e){return this._renderPathwayList(e)}renderRheaReactions(e){return e?.length?this._renderPathwayList(e.map(e=>({name:e.equation,url:`https://www.rhea-db.org/rhea/${e.id}`}))):``}_renderPathwayList(e){return e?.length?`
            <div class="flex flex-col gap-2">
                ${e.map(e=>`
                    <div class="flex items-center py-1.5 border-b border-border-subtle">
                        ${e.url?`<a href="${j(e.url)}" target="_blank" rel="noopener noreferrer" class="font-body-sm text-accent hover:underline">${j(e.name)}</a>`:`<span class="font-body-sm">${j(e.name)}</span>`}
                    </div>
                `).join(``)}
            </div>
        `:``}renderTissueExpression(e){if(!e)return``;let{tissue_specificity:t,tissue_distribution:n,subcellular_location:r}=e,i=[];t&&i.push(j(t)),n&&i.push(j(n));let a=r?.length?`<div class="font-body-sm text-secondary">Subcellular location: <span class="text-primary">${r.map(j).join(`, `)}</span></div>`:``;return!i.length&&!a?``:`
            <div class="flex flex-col gap-1">
                ${i.length?`<div class="font-body-sm text-primary">${i.join(` · `)}</div>`:``}
                ${a}
            </div>
        `}renderOrthologs(e){if(!e||Object.keys(e).length===0)return``;let t={mouse:`Mouse`,zebrafish:`Zebrafish`,fly:`Fly`,yeast:`Yeast`};return`
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${Object.entries(e).map(([e,n])=>`${t[e]||e}: ${n.map(j).join(`, `)}`).join(` · `)}</div>
            </div>
        `}renderDisprotRegions(e){return!e||e.length===0?``:`
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${j(e.map(([e,t])=>`${e}-${t}`).join(`, `))}</div>
            </div>
        `}renderIntactPartners(e){return!e||e.length===0?``:`
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${e.map(j).join(`, `)}</div>
            </div>
        `}renderTractability(e){if(!e||Object.keys(e).length===0)return``;let t={SM:`Small molecule`,AB:`Antibody`,PR:`PROTAC`,OC:`Other modality`};return`
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${Object.entries(e).map(([e,n])=>`${t[e]||e}: ${n.map(j).join(`, `)}`).join(` · `)}</div>
            </div>
        `}renderSharedAnnotations(e,t){let n=Object.values(this.annotationsCache).filter(e=>e?.accession);if(n.length<2){e.classList.add(`hidden`),e.classList.remove(`flex`);return}let r=n.map(e=>new Set((e.domains||[]).map(e=>e.id||e.name).filter(Boolean))),i=[],a=new Set;for(let e of n[0].domains||[]){let t=e.id||e.name;t&&!a.has(t)&&r.every(e=>e.has(t))&&(a.add(t),i.push({id:e.id,name:e.name,type:e.type}))}let o=n.map(e=>new Set((e.go_terms||[]).map(e=>e.id||e.name).filter(Boolean))),s=[],c=new Set;for(let e of n[0].go_terms||[]){let t=e.id||e.name;t&&!c.has(t)&&o.every(e=>e.has(t))&&(c.add(t),s.push({id:e.id,name:e.name,aspect:e.aspect}))}i.length===0&&s.length===0?(e.classList.add(`hidden`),e.classList.remove(`flex`),t.innerHTML=``):(e.classList.remove(`hidden`),e.classList.add(`flex`),t.innerHTML=`
            ${q(i)}
            ${J(s)}
        `)}_computeMeanTmScore(){let e=this.tmScoreMatrix?.index,t=this.tmScoreMatrix?.data;if(e?.length>=2&&Array.isArray(t)){let n=[];for(let r=0;r<e.length;r++)for(let i=r+1;i<e.length;i++)typeof t[r]?.[i]==`number`&&n.push(t[r][i]);if(n.length>0)return n.reduce((e,t)=>e+t,0)/n.length}let n=Object.values(this.qualityMetrics||{}).map(e=>e?.tm_score).filter(e=>typeof e==`number`);return n.length>0?n.reduce((e,t)=>e+t,0)/n.length:null}_buildHealthBadges(){let e=[],t=this.ramachandranStats?.favored_percent;if(typeof t==`number`){let n=`Strained Backbone`,r=`text-error border-error/30 bg-error/15`;t>=95?(n=`Healthy Backbone`,r=`text-success border-success/30 bg-success/15`):t>=90&&(n=`Acceptable Backbone`,r=`text-tertiary border-tertiary/30 bg-tertiary/15`);let i=this.ramachandranStats.outlier_count??0;e.push({label:n,cls:r,detail:`${t.toFixed(1)}% favored dihedral angles (${i} outliers)`})}let n=this._computeMeanTmScore();if(n!=null){let t=n>=.5;e.push({label:t?`Same Fold Family`:`Distinct Folds`,cls:t?`text-success border-success/30 bg-success/15`:`text-tertiary border-tertiary/30 bg-tertiary/15`,detail:`Mean TM-score ${n.toFixed(2)} (${t?`> 0.50 confirms shared global fold`:`< 0.50 indicates different global folds`})`})}return e}renderAnalyticsVerdictBanner(){let e=this.element?.querySelector(`#analytics-verdict-banner`);if(!e)return;let t=this._buildHealthBadges(),n=Array.isArray(this.insights)&&this.insights.length>0;if(t.length===0&&!n)e.classList.add(`hidden`),e.classList.remove(`flex`),e.innerHTML=``;else{if(e.innerHTML=``,t.length>0){let n=document.createElement(`div`);n.className=`flex flex-wrap items-center gap-2`,t.forEach(e=>{let t=document.createElement(`span`);t.className=`px-2 py-0.5 rounded border font-mono text-[10px] uppercase tracking-wider ${e.cls}`,t.textContent=e.label,n.appendChild(t)}),e.appendChild(n);let r=document.createElement(`p`);r.className=`font-body-sm text-[12px] text-secondary leading-relaxed`,r.textContent=t.map(e=>e.detail).join(` · `),e.appendChild(r)}else{let t=document.createElement(`p`);t.className=`font-body-sm text-[12px] text-secondary leading-relaxed`,t.textContent=`Run insights are ready — switch to the Insights sub-tab to read plain-English takeaways.`,e.appendChild(t)}e.classList.remove(`hidden`),e.classList.add(`flex`)}}renderVisuals(){this.element&&(this.renderAnalyticsVerdictBanner(),this.renderRamachandranSection(),this.renderQualityMetricsTable(),this.renderSecondaryStructureSection(),this.renderPairwiseTmScoreTable(),this.renderRmsfChart(),this.renderRmsdHeatmap(),this.populateContactMapSelectors(),this.populatePaeSelector(),this.populateFlexibilitySelector(),this.populateDiffNarrativeSelectors(),this.renderPhyloTree(),this.renderInsightsList(),this.populateAnnotationsPicker(),this.activeSubTab===`annotations`&&this.structures.length>0&&this.annotationsLoadedForKey!==this._structuresKey()?this.loadAllAnnotations():this.renderAnnotationsPanel())}renderRamachandranSection(){let e=this.element.querySelector(`#ramachandran-score`),t=this.element.querySelector(`#ramachandran-outliers`),n=this.element.querySelector(`#ramachandran-outliers-list-card`),r=this.element.querySelector(`#ramachandran-outliers-list`);this.ramachandranStats?.favored_percent==null?(e.innerText=`--`,t.innerText=`--`,n.classList.add(`hidden`)):(e.innerText=`${this.ramachandranStats.favored_percent.toFixed(1)}%`,t.innerText=this.ramachandranStats.outlier_count,this.ramachandranStats.outlier_count>0&&this.ramachandranStats.outliers_list?.length>0?(n.classList.remove(`hidden`),r.innerHTML=``,this.ramachandranStats.outliers_list.forEach(e=>{let t=document.createElement(`span`);t.className=`px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle text-error font-mono text-[10px]`,t.innerText=e,r.appendChild(t)})):n.classList.add(`hidden`))}renderSecondaryStructureSection(){let e=this.element.querySelector(`#secondary-structure-card`);this.secondaryStructureStats?.total_residues==null||this.secondaryStructureStats.total_residues===0?e.classList.add(`hidden`):(e.classList.remove(`hidden`),this.element.querySelector(`#ss-helix-percent`).innerText=`${this.secondaryStructureStats.helix_percent.toFixed(1)}%`,this.element.querySelector(`#ss-sheet-percent`).innerText=`${this.secondaryStructureStats.sheet_percent.toFixed(1)}%`,this.element.querySelector(`#ss-coil-percent`).innerText=`${this.secondaryStructureStats.coil_percent.toFixed(1)}%`)}renderPairwiseTmScoreTable(){let e=this.element.querySelector(`#pairwise-tm-score-card`),t=this.element.querySelector(`#pairwise-tm-score-table-body`),n=this.tmScoreMatrix?.index,r=this.tmScoreMatrix?.data;if(!n||!r||n.length<2){e.classList.add(`hidden`);return}e.classList.remove(`hidden`);let i=[];for(let e=0;e<n.length;e++)for(let t=e+1;t<n.length;t++)i.push({a:n[e],b:n[t],value:r[e][t]});t.innerHTML=i.map(e=>{let t=j(e.a||``),n=j(e.b||``);return`
            <tr>
                <td class="py-1 font-mono"><span class="block max-w-[220px] truncate" title="${t} &harr; ${n}">${t} &harr; ${n}</span></td>
                <td class="py-1 font-mono">${typeof e.value==`number`?e.value.toFixed(3):`—`}</td>
            </tr>
        `}).join(``)}renderQualityMetricsTable(){let e=this.element.querySelector(`#quality-metrics-table-card`),t=this.element.querySelector(`#quality-metrics-table-body`),n=this.qualityMetrics?Object.entries(this.qualityMetrics):[];n.length===0?e.classList.add(`hidden`):(e.classList.remove(`hidden`),t.innerHTML=``,n.forEach(([e,n])=>{let r=document.createElement(`tr`);r.className=`border-b border-border-subtle last:border-0`;let i=document.createElement(`td`);i.className=`py-1 font-mono text-primary`;let a=document.createElement(`span`);a.className=`block max-w-[180px] truncate`,a.title=e,a.textContent=e,i.appendChild(a);let o=document.createElement(`td`);o.className=`py-1 text-primary`,o.textContent=n?.tm_score==null?`--`:n.tm_score.toFixed(3);let s=document.createElement(`td`);s.className=`py-1 text-primary`,s.textContent=n?.gdt_ts==null?`--`:n.gdt_ts.toFixed(3),r.appendChild(i),r.appendChild(o),r.appendChild(s),t.appendChild(r)}))}_plotSafe(e,t,n){return!e||typeof Plotly>`u`?!1:(Plotly.newPlot(e,t,n,{responsive:!0,displayModeBar:!1}),!0)}renderRmsfChart(){let e=this.element.querySelector(`#rmsf-plotly-chart`);if(!this.rmsfValues?.length){e.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">${this.currentRunId?`No residue fluctuation data available.`:`Run alignment to display interactive RMSF chart.`}</div>`;return}e.innerHTML=``;let t={x:Array.from({length:this.rmsfValues.length},(e,t)=>t+1),y:this.rmsfValues,type:`scatter`,mode:`lines`,line:{color:`#E2846A`,width:2.5,shape:`spline`},fill:`tozeroy`,fillcolor:`rgba(226, 132, 106, 0.1)`,hoverinfo:`x+y`,name:`RMSF`};this._plotSafe(e,[t],{xaxis:{title:`Alignment Position`,gridcolor:`#2C2620`,zeroline:!1},yaxis:{title:`RMSF (Å)`,gridcolor:`#2C2620`,zeroline:!1},margin:{l:50,r:20,t:20,b:40},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,height:280,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`}})}renderRmsdHeatmap(){let e=this.element.querySelector(`#rmsd-plotly-heatmap`);if(!this.heatmapFig?.data){e.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">${this.currentRunId?`No pairwise heatmap figure available.`:`Run alignment to display interactive heatmap.`}</div>`;return}e.innerHTML=``;let t={...this.heatmapFig.layout,width:void 0,height:280,margin:{l:50,r:20,t:30,b:50},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`}};this._plotSafe(e,this.heatmapFig.data,t)}_populateStructureOptions(e,t,n=`Select a structure`){let r=e.value;if(e.innerHTML=``,t.length===0){let t=document.createElement(`option`);t.value=``,t.textContent=n,e.appendChild(t)}t.forEach(({pdbId:t})=>{let n=document.createElement(`option`);n.value=t,n.textContent=t,e.appendChild(n)}),t.some(e=>e.pdbId===r)&&(e.value=r)}populateContactMapSelectors(){let e=[this.element.querySelector(`#contact-map-pdb-select`)],t=[this.element.querySelector(`#diff-distance-pdb-a-select`),this.element.querySelector(`#diff-distance-pdb-b-select`)];[...e,...t].forEach(e=>this._populateStructureOptions(e,this.structures)),t[1]&&this.structures.length>1&&t[0].value===t[1].value&&(t[1].value=this.structures[1].pdbId),this.updateContactMapButtonStates()}updateContactMapButtonStates(){let e=!!this.currentRunId,t=this.element.querySelector(`#contact-map-pdb-select`),n=this.element.querySelector(`#contact-map-load-btn`);n&&(n.disabled=!e||!t.value);let r=this.element.querySelector(`#diff-distance-pdb-a-select`).value,i=this.element.querySelector(`#diff-distance-pdb-b-select`).value,a=this.element.querySelector(`#diff-distance-load-btn`);a&&(a.disabled=!e||!r||!i||r===i)}populatePaeSelector(){let e=this.element.querySelector(`#pae-pdb-select`),t=this.structures.filter(({pdbId:e})=>e.toUpperCase().startsWith(`AF-`));this._populateStructureOptions(e,t,`No AlphaFold structures loaded`);let n=this.element.querySelector(`#pae-load-btn`);n&&(n.disabled=!e.value)}async loadPae(){let e=this.element.querySelector(`#pae-pdb-select`).value,t=this.element.querySelector(`#pae-plotly`);if(e){t.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading PAE&hellip;</div>`;try{let t=await ri(e);this.renderPaeHeatmap(t)}catch(e){console.error(`Failed to load PAE:`,e),t.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">No PAE data available for this structure.</div>`}}}renderPaeHeatmap(e){let t=this.element.querySelector(`#pae-plotly`);if(!t)return;if(!Array.isArray(e?.pae)||e.pae.length===0){t.className=`w-full min-h-[36px]`,t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No PAE matrix data returned for this structure.</div>`;return}t.className=`w-full h-[240px]`,t.innerHTML=``;let n={z:e.pae,type:`heatmap`,colorscale:[[0,`#3E5C9A`],[.5,`#C9A063`],[1,`#B23A3A`]],showscale:!0};this._plotSafe(t,[n],{height:240,margin:{l:40,r:10,t:10,b:30},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`},yaxis:{autorange:`reversed`}})}populateFlexibilitySelector(){let e=this.element.querySelector(`#flexibility-pdb-select`);this._populateStructureOptions(e,this.structures);let t=this.element.querySelector(`#flexibility-load-btn`);t&&(t.disabled=!e.value)}async loadFlexibility(){let e=this.element.querySelector(`#flexibility-pdb-select`).value,t=this.element.querySelector(`#flexibility-plotly`);if(e){t.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading flexibility prediction&hellip;</div>`;try{let t=await dr(e,this.currentRunId);this.renderFlexibilityChart(t.flexibility)}catch(e){console.error(`Failed to load flexibility prediction:`,e),t.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">${j(e.message||`No flexibility prediction available for this structure.`)}</div>`}}}renderFlexibilityChart(e){let t=this.element.querySelector(`#flexibility-plotly`);if(!t)return;if(!Array.isArray(e?.residue_numbers)||e.residue_numbers.length===0){t.className=`w-full min-h-[36px]`,t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No flexibility values available for this structure.</div>`;return}t.className=`w-full h-[240px]`,t.innerHTML=``;let n=[{x:e.residue_numbers,y:e.flexibility,type:`scatter`,mode:`lines`,name:`Predicted flexibility (GNM)`,line:{color:`#8B5CF6`}}];e.b_factor&&n.push({x:e.residue_numbers,y:e.b_factor,type:`scatter`,mode:`lines`,name:`Real B-factor`,yaxis:`y2`,line:{color:`#F59E0B`,dash:`dot`}});let r={height:240,margin:{l:40,r:e.b_factor?40:10,t:10,b:e.b_factor?55:35},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`},xaxis:{title:`Residue`},yaxis:{title:`Predicted flexibility (0-1)`},yaxis2:e.b_factor?{title:`B-factor`,overlaying:`y`,side:`right`}:void 0,showlegend:!!e.b_factor,legend:{orientation:`h`,y:-.22}};this._plotSafe(t,n,r)}populateDiffNarrativeSelectors(){let e=[this.element.querySelector(`#diff-narrative-pdb-a-select`),this.element.querySelector(`#diff-narrative-pdb-b-select`)];e.forEach(e=>this._populateStructureOptions(e,this.structures)),this.structures.length>1&&e[0].value===e[1].value&&(e[1].value=this.structures[1].pdbId),this.updateDiffNarrativeButtonState()}_rmsdFor(e,t){let n=this.heatmapFig?.data?.[0];if(!n?.z||!n?.x||!n?.y)return null;let r=n.y.indexOf(e),i=n.x.indexOf(t);if(r===-1||i===-1)return null;let a=n.z[r]?.[i];return typeof a==`number`?a:null}_tmScoreFor(e,t){let n=this.tmScoreMatrix;if(!n?.data||!n?.index||!n?.columns)return null;let r=n.index.indexOf(e),i=n.columns.indexOf(t);if(r===-1||i===-1)return null;let a=n.data[r]?.[i];return typeof a==`number`?a:null}describeStructureDiff(){let e=this.element.querySelector(`#diff-narrative-pdb-a-select`).value,t=this.element.querySelector(`#diff-narrative-pdb-b-select`).value,n=this.element.querySelector(`#diff-narrative-text`);if(!n)return;if(!e||!t||e===t){n.textContent=`Select two different structures to compare.`;return}let r=this._rmsdFor(e,t),i;if(r===null){n.textContent=`No RMSD data available for this pair yet - run alignment first.`;return}i=r<2?`${e} and ${t} are structurally very similar (${r.toFixed(2)} Å RMSD).`:r<=5?`${e} and ${t} show moderate structural divergence (${r.toFixed(2)} Å RMSD).`:`${e} and ${t} are substantially different in shape (${r.toFixed(2)} Å RMSD).`;let a=this._tmScoreFor(e,t),o=``;a!==null&&(o=a>.9?` Their independent TM-score of ${a.toFixed(3)} confirms the same fold with high confidence.`:a>=.5?` Their independent TM-score of ${a.toFixed(3)} still indicates the same overall fold.`:` Their independent TM-score of ${a.toFixed(3)} suggests these may not share the same fold at all, despite the RMSD above.`),n.textContent=i+o}async loadContactMap(){let e=this.element.querySelector(`#contact-map-pdb-select`).value,t=this.element.querySelector(`#contact-map-plotly`);if(this.currentRunId&&e){t.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading contact map&hellip;</div>`;try{let t=await ai(this.currentRunId,e);this.renderContactMapHeatmap(t)}catch(e){console.error(`Failed to load contact map:`,e),t.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Failed to load contact map.</div>`}}}renderContactMapHeatmap(e){let t=this.element.querySelector(`#contact-map-plotly`);if(!t)return;if(e.capped){t.innerHTML=`
                <div class="flex items-center justify-center h-full text-secondary font-body-sm text-center px-4">
                    ${j(e.residue_count)} residues exceeds the dense-matrix cap - ${j(e.contacts?.length??0)} contacts found, too sparse to render as a heatmap here.
                </div>
            `;return}if(!Array.isArray(e?.matrix)||e.matrix.length===0){t.className=`w-full min-h-[36px]`,t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No contact map matrix available for this structure.</div>`;return}t.className=`w-full h-[240px]`,t.innerHTML=``;let n={z:e.matrix,type:`heatmap`,colorscale:[[0,`rgba(0,0,0,0)`],[1,`#C9A063`]],showscale:!1};this._plotSafe(t,[n],{height:240,margin:{l:40,r:10,t:10,b:30},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`},yaxis:{autorange:`reversed`}})}async loadDifferenceDistance(){let e=this.element.querySelector(`#diff-distance-pdb-a-select`).value,t=this.element.querySelector(`#diff-distance-pdb-b-select`).value,n=this.element.querySelector(`#diff-distance-plotly`);if(this.currentRunId&&e&&t){if(e===t)n.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Select two different structures.</div>`;else{n.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading difference-distance matrix&hellip;</div>`;try{let n=await oi(this.currentRunId,e,t);this.renderDifferenceDistanceHeatmap(n)}catch(e){console.error(`Failed to load difference-distance matrix:`,e),n.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">Failed to load difference-distance matrix.</div>`}}}}renderDifferenceDistanceHeatmap(e){let t=this.element.querySelector(`#diff-distance-plotly`);if(!t)return;if(e.capped){t.innerHTML=`
                <div class="flex items-center justify-center h-full text-secondary font-body-sm text-center px-4">
                    ${j(e.column_count)} aligned columns exceeds the dense-matrix cap - ${j(e.differences?.length??0)} notable shifts (&gt;3&Aring;) found, too sparse to render as a heatmap here.
                </div>
            `;return}if(!Array.isArray(e?.matrix)||e.matrix.length===0){t.className=`w-full min-h-[36px]`,t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No difference-distance matrix available for these structures.</div>`;return}t.className=`w-full h-[240px]`,t.innerHTML=``;let n={z:e.matrix,type:`heatmap`,colorscale:`YlOrRd`};this._plotSafe(t,[n],{height:240,margin:{l:40,r:10,t:10,b:30},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`},yaxis:{autorange:`reversed`}})}renderPhyloTree(){let e=this.element.querySelector(`#phylo-plotly-tree`);if(!this.treeFig?.data){e.innerHTML=`<div class="flex items-center justify-center h-full text-secondary font-body-sm">${this.currentRunId?`No phylogenetic tree figure available.`:`Run alignment to display interactive dendrogram.`}</div>`;return}e.innerHTML=``;let t={...this.treeFig.layout,width:void 0,height:280,margin:{l:60,r:20,t:30,b:40},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`}};this._plotSafe(e,this.treeFig.data,t)}renderInsightsList(){let e=this.element.querySelector(`#analytics-insights-list`),t=this.element.querySelector(`#analytics-insights-empty`);e.innerHTML=``,this.insights?.length>0?(t.classList.add(`hidden`),this.insights.forEach(t=>{let{icon:n,text:r}=uf(t),i=document.createElement(`li`);i.className=`font-body-sm text-primary border border-border-subtle rounded-md p-2 flex items-start gap-2`;let a=n?sf(n):null;a&&(a.classList.add(`text-accent`,`shrink-0`,`mt-0.5`),i.appendChild(a));let o=document.createElement(`span`);cf(o,r),i.appendChild(o),e.appendChild(i)})):this.currentRunId?(t.textContent=`No automated insights available for this run.`,t.classList.remove(`hidden`)):(t.textContent=`Run alignment to display automated insights.`,t.classList.remove(`hidden`))}},np=class{rmsdDf=null;pdbMetadata={};threshold=3;element=null;debounceTimer=null;onGoToWorkspace=null;constructor(e={}){this.onGoToWorkspace=e.onGoToWorkspace||(()=>{})}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-clusters-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Structural Families</span>
                    <h2 class="section-title">Structural clusters</h2>
                </div>
                <div class="section-caption">Structures with RMSD lower than this cutoff are grouped into the same family.</div>
            </header>

            <div class="section-body flex flex-col gap-6">
                <div id="clusters-guidance-banner" class="p-3.5 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-1.5 font-body-sm text-body-sm text-secondary leading-relaxed">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="font-label-sm text-label-sm uppercase tracking-wider text-primary">How Structural Clustering Works</span>
                        <span id="clusters-structure-count-badge" class="px-2 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-secondary">Cutoff: ${this.threshold.toFixed(2)} Å</span>
                    </div>
                    <p id="clusters-guidance-text">
                        Structures within the chosen RMSD distance cutoff are grouped into the same cluster. Use a tight cutoff (<strong class="font-mono text-primary">&lt; 2.0 Å</strong>) to separate open/closed conformations, or a broader cutoff (<strong class="font-mono text-primary">2.5–4.0 Å</strong>) to group related family members.
                    </p>
                </div>

                <div class="flex flex-col gap-2">
                    <div class="flex items-center justify-between">
                        <span class="font-label-sm text-label-sm text-secondary">RMSD threshold</span>
                        <span id="cluster-threshold-value" class="font-mono text-body-sm text-primary">${this.threshold.toFixed(2)} Å</span>
                    </div>
                    <input id="cluster-threshold-slider" type="range" min="0.1" max="10.0" step="0.1" value="${this.threshold.toFixed(1)}" aria-label="RMSD threshold"
                        class="w-full h-1.5 rounded-md appearance-none bg-surface-raised accent-accent cursor-pointer" />
                </div>

                <div id="clusters-list-container" class="flex flex-col">
                    <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                        <span class="material-symbols-outlined text-[24px] text-muted">bubble_chart</span>
                        <span>Run alignment to identify structural clusters.</span>
                        <button type="button" id="clusters-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                    </div>
                </div>
            </div>
        `,this.element=e,this.setupEventListeners(),e}setupEventListeners(){this.element.addEventListener(`click`,e=>{e.target&&e.target.closest(`#clusters-goto-workspace-btn`)&&this.onGoToWorkspace()}),this.element.querySelector(`#cluster-threshold-slider`).addEventListener(`input`,e=>{this.threshold=Number.parseFloat(e.target.value),this.element.querySelector(`#cluster-threshold-value`).innerText=`${this.threshold.toFixed(2)} Å`,this.updateGuidanceBanner(),clearTimeout(this.debounceTimer),this.debounceTimer=setTimeout(()=>this.loadClusters(),250)})}updateResults(e,t){this.rmsdDf=e,this.pdbMetadata=t||{},this.updateGuidanceBanner(),this.loadClusters()}updateGuidanceBanner(){if(!this.element)return;let e=this.element.querySelector(`#clusters-structure-count-badge`),t=this.element.querySelector(`#clusters-guidance-text`),n=this.rmsdDf?.index?.length||0;e&&(e.textContent=n>0?`${n} structures · Cutoff ${this.threshold.toFixed(2)} Å`:`Cutoff: ${this.threshold.toFixed(2)} Å`),t&&(t.innerHTML=n===2?`Comparing <strong class="font-mono text-primary">2 structures</strong> will either group them into 1 shared cluster (if RMSD &le; cutoff) or 2 separate clusters. <span class="text-muted">Tip: Add 3 or more structures in Workspace to discover multi-member conformational sub-families.</span>`:`Structures within the chosen RMSD distance cutoff are grouped into the same cluster. Use a tight cutoff (<strong class="font-mono text-primary">&lt; 2.0 Å</strong>) to separate open/closed conformations, or a broader cutoff (<strong class="font-mono text-primary">2.5–4.0 Å</strong>) to group related family members.`)}async loadClusters(){if(!this.element)return;let e=this.element.querySelector(`#clusters-list-container`);if(!this.rmsdDf)e.innerHTML=`
                <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                    <span class="material-symbols-outlined text-[24px] text-muted">bubble_chart</span>
                    <span>Run alignment to identify structural clusters.</span>
                    <button type="button" id="clusters-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                </div>
            `;else try{let e=await oe(this.rmsdDf,this.threshold);this.renderClusters(e.clusters)}catch(t){console.error(`Failed to compute structural clusters:`,t),e.innerHTML=`
                <div class="text-center py-8 text-error font-body-sm">
                    Failed to compute structural clusters.
                </div>
            `}}renderClusters(e){let t=this.element.querySelector(`#clusters-list-container`);t.innerHTML=!e||e.length===0?`
                <div class="text-center py-8 text-secondary font-body-sm">
                    No clusters identified with current settings.
                </div>
            `:e.map(e=>{let t=Array.isArray(e.members)?e.members:[],n=t.map(e=>`
                    <div class="flex items-center justify-between py-2 border-b border-border-subtle last:border-b-0">
                        <span class="font-mono text-body-sm text-primary">${j(e)}</span>
                        <span class="text-body-sm text-secondary truncate ml-2">${j(this.pdbMetadata[e]?.title||`Unknown Title`)}</span>
                    </div>
                `).join(``),r=typeof e.avg_rmsd==`number`?e.avg_rmsd.toFixed(2):`--`;return`
                <div class="border-t border-border pt-4 pb-2">
                    <div class="flex items-center justify-between mb-2">
                        <span class="font-body-md text-body-md font-semibold text-primary">
                            Cluster ${j(e.cluster_id)} <span class="text-secondary font-normal">(${t.length} members)</span>
                        </span>
                        <span class="font-label-sm text-label-sm text-secondary font-mono">
                            Avg RMSD: ${r} Å
                        </span>
                    </div>
                    <div class="flex flex-col">
                        ${n}
                    </div>
                </div>
            `}).join(``)}},rp=class{currentRunId=null;pastRuns=[];targetRunId=null;element=null;onGoToWorkspace=null;isSharedView=!1;_updateToken=0;_isComparing=!1;constructor(e={}){this.onGoToWorkspace=e.onGoToWorkspace||(()=>{}),this.isSharedView=!!e.isSharedView}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-comparison-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Batch Comparison</span>
                    <h2 class="section-title">Compare against a past run</h2>
                </div>
                <div class="section-caption">See how structural relationships shifted between this run and a prior one.</div>
            </header>

            <div class="section-body flex flex-col gap-8">
                <div id="comparison-controls" class="flex flex-col gap-2">
                    <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                        <span class="material-symbols-outlined text-[24px] text-muted">compare_arrows</span>
                        <span>Run an alignment to enable comparison.</span>
                        <button type="button" id="comparison-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                    </div>
                </div>

                <div id="comparison-results-container" class="flex flex-col gap-8"></div>
            </div>
        `,this.element=e,this.element.addEventListener(`click`,e=>{e.target?.closest(`#comparison-goto-workspace-btn`)&&this.onGoToWorkspace()}),e}async updateResults(e){let t=++this._updateToken;if(this.currentRunId=e,this.targetRunId=null,this.element&&(this.element.querySelector(`#comparison-results-container`).innerHTML=``),!e)this.renderControls();else{if(this.element){let e=this.element.querySelector(`#comparison-controls`);e&&(e.innerHTML=`
                    <div class="text-center py-6 text-secondary font-body-sm">
                        <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                        Loading past runs…
                    </div>
                `)}try{let n=await se(e);if(t!==this._updateToken)return;this.pastRuns=n.runs||[]}catch(e){if(t!==this._updateToken)return;console.error(`Failed to load comparison run list:`,e),this.pastRuns=[]}this.renderControls()}}renderControls(){if(!this.element)return;let e=this.element.querySelector(`#comparison-controls`);if(!this.currentRunId){e.innerHTML=`
                <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                    <span class="material-symbols-outlined text-[24px] text-muted">compare_arrows</span>
                    <span>Run an alignment to enable comparison.</span>
                    <button type="button" id="comparison-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                </div>
            `;return}if(this.pastRuns.length===0){e.innerHTML=`
                <div class="text-center py-4 text-secondary font-body-sm">
                    No other past runs found for comparison.
                </div>
            `;return}e.innerHTML=`
            <select id="comparison-target-select" aria-label="Past run to compare against" class="w-full bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary font-mono"></select>
            <button id="btn-run-comparison" class="btn-primary w-full py-2 px-3 rounded-md font-label-md text-label-md">
                Run Comparative Analysis
            </button>
        `;let t=e.querySelector(`#comparison-target-select`);this.pastRuns.forEach(e=>{let n=Array.isArray(e.proteins)&&e.proteins.length>0?e.proteins.join(`, `):`${e.proteins?.length||0} structures`,r=document.createElement(`option`);r.value=e.id,r.textContent=`${n} — ${e.timestamp} (${e.id.slice(0,12)})`,t.appendChild(r)}),this.targetRunId=this.pastRuns[0].id,e.querySelector(`#comparison-target-select`).addEventListener(`change`,e=>{this.targetRunId=e.target.value}),e.querySelector(`#btn-run-comparison`).addEventListener(`click`,()=>this.runComparison())}async runComparison(){if(!this.currentRunId||!this.targetRunId||this._isComparing)return;let e=this.element?.querySelector(`#btn-run-comparison`),t=this.element.querySelector(`#comparison-results-container`);this._isComparing=!0,e&&(e.disabled=!0),t.innerHTML=`
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Calculating differences...
            </div>
        `;try{let e=await ce(this.currentRunId,this.targetRunId);this.renderComparisonResults(e)}catch(e){console.error(`Batch comparison failed:`,e),t.innerHTML=`
                <div class="text-center py-8 text-error font-body-sm">
                    ${j(e.message||`No overlapping proteins found between these runs.`)}
                </div>
            `}finally{this._isComparing=!1,e&&(e.disabled=!1)}}renderComparisonResults(e){let t=this.element.querySelector(`#comparison-results-container`);t.innerHTML=`
            <div>
                <div class="flex items-baseline justify-between mb-3">
                    <span class="font-body-md text-body-md font-semibold text-primary">RMSD difference matrix (ΔRMSD)</span>
                    <span class="font-body-sm text-body-sm text-secondary">Positive = current run diverges more than the target.</span>
                </div>
                <div id="comparison-diff-heatmap" class="w-full h-[280px]"></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div class="stat-row stat-primary">
                    <span class="stat-key">Mean RMSD shift</span>
                    <span class="stat-value ${e.mean_rmsd_shift>=0?`text-error`:`text-success`}">${e.mean_rmsd_shift>=0?`+`:``}${e.mean_rmsd_shift.toFixed(3)} Å</span>
                </div>
                <div class="stat-row">
                    <span class="stat-key">Current mean</span>
                    <span class="stat-value">${e.current_mean_rmsd.toFixed(3)} Å</span>
                </div>
                <div class="stat-row">
                    <span class="stat-key">Target mean</span>
                    <span class="stat-value">${e.target_mean_rmsd.toFixed(3)} Å</span>
                </div>
            </div>
        `;let n=t.querySelector(`#comparison-diff-heatmap`),r=e.diff;if(typeof Plotly<`u`){let e={z:r.data,x:r.columns,y:r.index,type:`heatmap`,colorscale:`RdBu`,reversescale:!0,zmid:0};Plotly.newPlot(n,[e],{height:280,margin:{l:60,r:20,t:10,b:40},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`}},{responsive:!0,displayModeBar:!1})}if(r.data.every(e=>e.every(e=>e===0))){let e=document.createElement(`div`);e.className=`text-center py-2 text-success font-body-sm`,e.innerText=`Perfect Consensus: overlapping proteins are structurally identical in both runs.`,t.appendChild(e)}}},ip=20,ap=class{constructor(e={}){this.onReloadRun=e.onReloadRun,this.onGoToWorkspace=e.onGoToWorkspace||null,this.isSharedView=!!e.isSharedView,this.element=null,this.runsList=[],this.filterQuery=``,this.total=0}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-history-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Table — Session History</span>
                    <h2 class="section-title">Past runs</h2>
                </div>
                ${this.isSharedView?`<span class="font-label-sm text-label-sm text-muted">Shared View (Read-only)</span>`:`<button id="history-clear-all-btn" class="font-label-sm text-label-sm text-secondary hover:text-error transition-colors underline decoration-dotted">Clear All History</button>`}
            </header>

            <div class="section-body flex flex-col gap-6">
                <div class="flex flex-col gap-1">
                    <input id="history-search-input" type="search" placeholder="Filter loaded runs by PDB ID, tag, note, or mode (compare / discover)…" aria-label="Filter loaded past runs" class="w-full bg-surface-raised border border-border rounded-md px-3 py-1.5 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" />
                    <span id="history-filter-status" class="hidden font-mono text-[10px] text-muted"></span>
                </div>
                <div id="history-runs-list" class="flex flex-col">
                    <div class="text-center py-12 text-secondary font-body-sm">
                        <span class="animate-spin material-symbols-outlined text-[24px] mb-2">sync</span>
                        Loading run logs...
                    </div>
                </div>

                <details id="history-trend-disclosure" class="group border border-border rounded-lg p-4 bg-surface">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            RMSD trend across runs
                        </span>
                        <span class="font-mono text-[11px] text-muted">Compare multi-run trajectory</span>
                    </summary>
                    <div class="flex flex-col gap-2 pt-3 pl-5">
                        <span class="font-body-sm text-body-sm text-secondary">Pick 2 or more past runs (Ctrl/Cmd-click for multiple) to see how their structural similarity has shifted over time.</span>
                        <div class="flex gap-2 items-center">
                            <select id="trend-run-select" multiple size="4" aria-label="Past runs to compare RMSD trend across (select 2 or more)" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm font-mono"></select>
                            <button id="trend-load-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md self-start">Show trend</button>
                        </div>
                        <div id="trend-plotly" class="w-full min-h-[36px]">
                            <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                Select runs above and click "Show trend".
                            </div>
                        </div>
                    </div>
                </details>
            </div>
        `,this.element=e,this.element.querySelector(`#history-clear-all-btn`)?.addEventListener(`click`,()=>this.clearAll()),this.element.querySelector(`#trend-load-btn`).addEventListener(`click`,()=>this.loadTrend()),this.element.querySelector(`#history-trend-disclosure`)?.addEventListener(`toggle`,e=>{if(!e.currentTarget.open||typeof Plotly>`u`)return;let t=this.element?.querySelector(`#trend-plotly`);t?.data&&Plotly.Plots.resize(t)}),this.element.querySelector(`#history-search-input`)?.addEventListener(`input`,e=>{this.filterQuery=e.target.value.trim().toLowerCase(),this._applySearchFilter()}),this.element.addEventListener(`click`,e=>{e.target?.closest(`#history-goto-workspace-btn`)&&this.onGoToWorkspace&&this.onGoToWorkspace()}),this.loadHistoryData(),e}async clearAll(){if(!(this.isSharedView||this.runsList.length===0)&&await ec({title:`Clear Run History`,message:`Clear all past alignment runs from history? This cannot be undone.`,confirmLabel:`Clear All`,danger:!0}))try{await ct(),this.runsList=[],this.total=0,this._syncClearButtonState(),this.populateTrendSelect();let e=this.element.querySelector(`#history-runs-list`);e.innerHTML=this._emptyStateHTML(),W(`Run history cleared.`,`success`)}catch(e){console.error(`Failed to clear history:`,e),W(e.message||`Failed to clear history.`,`error`)}}_emptyStateHTML(e=`No past alignment sessions found.`){return`
            <div class="flex flex-col items-center justify-center py-10 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                <span class="material-symbols-outlined text-[24px] text-muted">history</span>
                <span>${j(e)}</span>
                ${this.onGoToWorkspace?`<button type="button" id="history-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>`:``}
            </div>
        `}_syncClearButtonState(){let e=this.element?.querySelector(`#history-clear-all-btn`);if(!e)return;let t=this.runsList.length===0;e.disabled=t,e.classList.toggle(`opacity-40`,t),e.classList.toggle(`cursor-not-allowed`,t)}_applySearchFilter(){if(!this.element)return;let e=this.element.querySelector(`#history-runs-list`),t=this.element.querySelector(`#history-filter-status`);if(e.innerHTML=``,this.runsList.length===0){t?.classList.add(`hidden`),e.innerHTML=this._emptyStateHTML();return}let n=this.filterQuery,r=n?this.runsList.filter(e=>JSON.stringify([e.id,e.pdb_ids,e.timestamp,e.notes,e.tags,e.metadata?.notes,e.metadata?.tags,e.metadata?.run_type||`compare`]).toLowerCase().includes(n)):this.runsList;t&&(n&&this.total>this.runsList.length?(t.textContent=`Showing ${r.length} matching runs from ${this.runsList.length} loaded (${this.total} total — Load More to search older runs).`,t.classList.remove(`hidden`)):t.classList.add(`hidden`)),r.length===0?e.innerHTML=this._emptyStateHTML(`No past runs match your filter among loaded runs.`):(this.renderRuns(r),n||this.renderLoadMoreControl())}async loadHistoryData(){let e=this.element.querySelector(`#history-runs-list`);try{let t=await at(ip,0);if(this.runsList=t.runs||[],this.total=t.total||this.runsList.length,this._syncClearButtonState(),e.innerHTML=``,this.runsList.length===0){e.innerHTML=this._emptyStateHTML();return}this.renderRuns(this.runsList),this.renderLoadMoreControl(),this.populateTrendSelect()}catch(t){console.error(`Failed to load history data:`,t),e.innerHTML=`
                <div class="text-center py-12 text-error font-body-sm">
                    Failed to retrieve session history log.
                </div>
            `}}renderRuns(e){let t=this.element.querySelector(`#history-runs-list`);e.forEach(e=>{let n=document.createElement(`div`),r;n.className=`flex flex-col gap-2 py-3 border-b border-border-subtle hover:bg-surface-raised transition-colors cursor-pointer group px-2 -mx-2 rounded-md`;try{r=typeof e.pdb_ids==`string`?JSON.parse(e.pdb_ids):e.pdb_ids}catch{r=[e.pdb_ids]}let i=e.timestamp;try{let t=new Date(e.timestamp);Number.isNaN(t.getTime())||(i=t.toLocaleString())}catch{}let a=(e.metadata?.run_type||`compare`)===`discover`?`Discover`:`Compare`;n.innerHTML=`
                <div class="flex justify-between items-center">
                    <div class="flex items-center gap-4">
                        <span class="px-1.5 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[10px] text-secondary uppercase" data-field="type"></span>
                        <span class="font-body-sm font-bold text-primary group-hover:text-accent font-mono" data-field="id"></span>
                        <div class="flex gap-1" data-field="pids"></div>
                    </div>
                    <div class="flex items-center gap-4">
                        <span class="text-[10px] font-medium capitalize" data-field="status"></span>
                        <span class="font-label-sm text-[10px] text-secondary" data-field="time"></span>
                        ${this.isSharedView?``:`<button class="notes-toggle-btn font-label-sm text-label-sm text-secondary hover:text-accent transition-colors underline decoration-dotted">Notes &amp; tags</button>`}
                        <button class="share-run-btn font-label-sm text-label-sm text-secondary hover:text-accent transition-colors underline decoration-dotted">Share</button>
                        ${this.isSharedView?``:`<button class="delete-run-btn font-label-sm text-label-sm text-secondary hover:text-error transition-colors underline decoration-dotted">Delete</button>`}
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5" data-field="tags-display"></div>
                <div class="hidden flex-col gap-2 pt-1" data-field="notes-editor">
                    <textarea class="notes-input w-full bg-surface border border-border rounded-md px-2 py-1.5 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent" rows="2" placeholder="Add a note about this run..." aria-label="Note about this run"></textarea>
                    <input type="text" class="tags-input w-full bg-surface border border-border rounded-md px-2 py-1.5 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" placeholder="Comma-separated tags, e.g. kinase, review" aria-label="Tags for this run" />
                    <div class="flex gap-2">
                        <button class="notes-save-btn btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm">Save</button>
                        <button class="notes-cancel-btn px-3 py-1 rounded-md font-label-sm text-label-sm text-secondary hover:text-primary">Cancel</button>
                    </div>
                </div>
            `,n.querySelector(`[data-field="type"]`).textContent=a,n.querySelector(`[data-field="id"]`).textContent=e.id;let o=n.querySelector(`[data-field="status"]`),s=e.status||`success`;o.textContent=s,o.classList.add(s===`success`?`text-success`:`text-error`),n.querySelector(`[data-field="time"]`).textContent=i;let c=n.querySelector(`[data-field="pids"]`);r.forEach(e=>{let t=document.createElement(`span`);t.className=`px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary`,t.textContent=e,c.appendChild(t)}),this.renderTagsDisplay(n,e),n.addEventListener(`click`,()=>{this.onReloadRun(e)});let l=n.querySelector(`.notes-toggle-btn`),u=n.querySelector(`[data-field="notes-editor"]`),d=n.querySelector(`.notes-input`),f=n.querySelector(`.tags-input`);u?.addEventListener(`click`,e=>e.stopPropagation()),l?.addEventListener(`click`,t=>{t.stopPropagation(),d.value=e.metadata?.notes||``,f.value=(e.metadata?.tags||[]).join(`, `),u.classList.remove(`hidden`),u.classList.add(`flex`)}),n.querySelector(`.notes-cancel-btn`)?.addEventListener(`click`,e=>{e.stopPropagation(),u.classList.add(`hidden`),u.classList.remove(`flex`)}),n.querySelector(`.notes-save-btn`)?.addEventListener(`click`,async t=>{t.stopPropagation();let r=d.value.trim(),i=f.value.split(`,`).map(e=>e.trim()).filter(Boolean);try{await st(e.id,{notes:r,tags:i}),e.metadata={...e.metadata,notes:r,tags:i},this.renderTagsDisplay(n,e),u.classList.add(`hidden`),u.classList.remove(`flex`),W(`Notes saved.`,`success`)}catch(e){console.error(`Failed to save run notes:`,e),W(e.message||`Failed to save notes.`,`error`)}});let p=n.querySelector(`.share-run-btn`);p.addEventListener(`click`,async t=>{t.stopPropagation();try{if(!navigator.clipboard?.writeText)throw Error(`Clipboard unavailable`);await navigator.clipboard.writeText(it(e.id));let t=p.innerText;p.innerText=`Copied!`,setTimeout(()=>{p.innerText=t},1500)}catch{W(`Could not copy share link to clipboard.`,`error`)}}),n.querySelector(`.delete-run-btn`)?.addEventListener(`click`,async r=>{if(r.stopPropagation(),await ec({title:`Delete Run`,message:`Delete run ${e.id}? This cannot be undone.`,confirmLabel:`Delete`,danger:!0}))try{await ot(e.id),this.runsList=this.runsList.filter(t=>t.id!==e.id),this.total=Math.max(0,this.total-1),this._syncClearButtonState(),this.populateTrendSelect(),n.remove(),this.runsList.length===0?t.innerHTML=this._emptyStateHTML():this.renderLoadMoreControl(),W(`Run deleted.`,`success`)}catch(e){console.error(`Failed to delete run:`,e),W(e.message||`Failed to delete run.`,`error`)}}),t.appendChild(n)})}renderTagsDisplay(e,t){let n=e.querySelector(`[data-field="tags-display"]`);if(n.innerHTML=``,(t.metadata?.tags||[]).forEach(e=>{let t=document.createElement(`span`);t.className=`px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle text-secondary font-mono text-[10px]`,t.textContent=e,n.appendChild(t)}),t.metadata?.notes){let e=document.createElement(`span`);e.className=`font-body-sm text-[11px] text-secondary italic`,e.textContent=t.metadata.notes,n.appendChild(e)}}renderLoadMoreControl(){let e=this.element.querySelector(`#history-runs-list`),t=this.element.querySelector(`#history-load-more-btn`);if(t&&t.remove(),this.runsList.length>=this.total)return;let n=document.createElement(`button`);n.id=`history-load-more-btn`,n.className=`w-full py-3 text-secondary hover:text-primary font-label-md text-label-md transition-colors shrink-0`,n.innerText=`Load More (${this.runsList.length}/${this.total})`,n.addEventListener(`click`,()=>this.loadMore()),e.appendChild(n)}async loadMore(){try{let e=await at(ip,this.runsList.length),t=e.runs||[];this.total=e.total||this.total,this.runsList=this.runsList.concat(t),this.renderRuns(t),this.renderLoadMoreControl(),this.populateTrendSelect()}catch(e){console.error(`Failed to load more history:`,e)}}populateTrendSelect(){let e=this.element.querySelector(`#trend-run-select`);if(!e)return;let t=new Set([...e.selectedOptions].map(e=>e.value));e.innerHTML=``,this.runsList.forEach(n=>{let r;try{r=typeof n.pdb_ids==`string`?JSON.parse(n.pdb_ids):n.pdb_ids}catch{r=[n.pdb_ids]}let i=Array.isArray(r)&&r.length>0?r.join(`, `):n.id,a=document.createElement(`option`);a.value=n.id,a.textContent=`${i} — ${n.timestamp} (${n.id})`,a.selected=t.has(n.id),e.appendChild(a)})}async loadTrend(){let e=this.element.querySelector(`#trend-run-select`),t=this.element.querySelector(`#trend-plotly`),n=[...e.selectedOptions].map(e=>e.value);if(n.length<2)t.className=`w-full min-h-[36px]`,t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">Select at least 2 runs to compare a trend.</div>`;else{t.className=`w-full min-h-[36px]`,t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">Loading trend&hellip;</div>`;try{let e=await cr(n);this.renderTrendChart(e.trend||[])}catch(e){console.error(`Failed to load run trend:`,e),t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">Failed to load run trend.</div>`}}}renderTrendChart(e){let t=this.element.querySelector(`#trend-plotly`);if(!t)return;if(e.length===0){t.className=`w-full min-h-[36px]`,t.innerHTML=`<div class="flex items-center justify-center py-2 text-secondary font-body-sm">None of the selected runs have a usable RMSD matrix.</div>`;return}t.className=`w-full h-[220px]`,t.innerHTML=``;let n=e.map(e=>e.timestamp),r=[{x:n,y:e.map(e=>e.mean_rmsd),name:`Mean RMSD`,type:`scatter`,mode:`lines+markers`,line:{color:`#C9A063`}},{x:n,y:e.map(e=>e.max_rmsd),name:`Max RMSD`,type:`scatter`,mode:`lines+markers`,line:{color:`#8B5CF6`}}];typeof Plotly<`u`&&Plotly.newPlot(t,r,{height:220,margin:{l:40,r:10,t:10,b:60},paper_bgcolor:`rgba(0,0,0,0)`,plot_bgcolor:`rgba(0,0,0,0)`,font:{family:`Inter, sans-serif`,size:10,color:`#A79E8E`},legend:{orientation:`h`,y:-.3},xaxis:{tickangle:-30}},{responsive:!0,displayModeBar:!1})}},op=5,sp=class{constructor(e){this.onReloadRun=e.onReloadRun,this.onQuickStart=e.onQuickStart,this.onStartStoryTour=e.onStartStoryTour||null,this.onGoToWorkspace=e.onGoToWorkspace||(()=>{}),this.element=null,this._unsubscribeMode=L(()=>{this._syncTelemetryDisclosure()})}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-dashboard-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Mission Control</span>
                    <h2 class="section-title">Dashboard</h2>
                </div>
            </header>

            <div class="section-body flex flex-col gap-8">
                <div class="flex flex-col gap-3">
                    <span class="font-label-md text-label-md text-accent uppercase tracking-wider flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-[16px]">auto_stories</span>
                        Interactive 3D Story Tours
                    </span>
                    <div id="dashboard-story-tours" class="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full"></div>
                </div>

                <div class="flex flex-col gap-3 border-t border-border pt-6">
                    <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Quick start comparisons</span>
                    <div id="dashboard-quick-start" class="flex flex-wrap gap-2"></div>
                </div>

                <div id="dashboard-stats" class="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-border pt-6">
                    <div class="stat-row stat-primary">
                        <span class="stat-key">Total runs</span>
                        <span id="stat-total-runs" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Proteins analyzed</span>
                        <span id="stat-total-proteins" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Cache size</span>
                        <span id="stat-cache-size" class="stat-value">--</span>
                    </div>
                </div>

                <div class="flex flex-col gap-3 border-t border-border pt-6">
                    <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Recent activity</span>
                    <div id="dashboard-recent-runs" class="flex flex-col">
                        <div class="text-center py-8 text-secondary font-body-sm">
                            <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                            Loading recent activity...
                        </div>
                    </div>
                </div>

                <details id="dashboard-telemetry-disclosure" class="group rounded-lg bg-surface-raised border border-border-subtle p-4">
                    <summary class="cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden flex items-center justify-between">
                        <span class="font-label-sm text-label-sm uppercase tracking-wider text-accent font-semibold flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[16px]">monitor_heart</span>
                            System &amp; Engine Telemetry
                        </span>
                        <span class="material-symbols-outlined text-[16px] text-secondary transition-transform group-open:rotate-180">expand_more</span>
                    </summary>
                    <div id="dashboard-system-diagnostics" class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-body-sm pt-3 mt-2 border-t border-border-subtle">
                        <div class="flex flex-col gap-0.5">
                            <span class="text-secondary text-[11px] uppercase font-mono">Alignment Engine</span>
                            <span id="dashboard-engine-status" class="font-mono text-primary font-semibold">Checking...</span>
                        </div>
                        <div class="flex flex-col gap-0.5">
                            <span class="text-secondary text-[11px] uppercase font-mono">Process Memory</span>
                            <span id="dashboard-memory-status" class="font-mono text-primary font-semibold">-- MB</span>
                        </div>
                        <div class="flex flex-col gap-0.5">
                            <span class="text-secondary text-[11px] uppercase font-mono">Hardware Acceleration</span>
                            <span id="dashboard-webgl-status" class="font-mono text-secondary font-semibold">Checking...</span>
                        </div>
                    </div>
                </details>
            </div>
        `,this.element=e,this.renderStoryTours(),this.renderQuickStart(),this._updateWebglStatus(),this._syncTelemetryDisclosure(),this.loadDashboardData(),e}_updateWebglStatus(){let e=this.element?.querySelector(`#dashboard-webgl-status`),t;if(e){try{let e=document.createElement(`canvas`);t=!!(e.getContext?.(`webgl2`)||e.getContext?.(`webgl`)||e.getContext?.(`experimental-webgl`))}catch{t=!1}e.textContent=t?`WebGL Active`:`Unavailable / Disabled`,e.className=t?`font-mono text-success font-semibold`:`font-mono text-warning font-semibold`}}_syncTelemetryDisclosure(){let e=this.element?.querySelector(`#dashboard-telemetry-disclosure`);if(!e)return;let t=I();e.open=t===`researcher`,e.classList.toggle(`hidden`,t===`explorer`)}renderStoryTours(){let e=this.element?.querySelector(`#dashboard-story-tours`);e&&(e.innerHTML=``,uc.forEach(t=>{let n=document.createElement(`button`);n.type=`button`,n.className=`story-tour-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1.5 shadow-sm`,n.innerHTML=`
                <div class="flex items-center justify-between w-full">
                    <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                        <span class="material-symbols-outlined text-[18px] text-accent">${j(t.icon)}</span>
                        ${j(t.title)}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent">${j(t.tag)}</span>
                </div>
                <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${j(t.summary)}</span>
                <span class="font-mono text-[11px] text-muted mt-0.5">PDB ${j(t.pdbId)} &middot; ${t.chapters.length} Guided 3D Chapters</span>
            `,n.addEventListener(`click`,()=>{this.onStartStoryTour?this.onStartStoryTour(t):this.onQuickStart([t.pdbId])}),e.appendChild(n)}))}renderQuickStart(){let e=this.element.querySelector(`#dashboard-quick-start`);e.innerHTML=``,e.className=`grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full`,lc.forEach(t=>{let n=document.createElement(`button`);n.type=`button`,n.className=`quick-start-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1.5 shadow-sm`,n.innerHTML=`
                <div class="flex items-center justify-between w-full">
                    <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                        <span class="material-symbols-outlined text-[18px] text-accent">${j(t.icon||`science`)}</span>
                        ${j(t.label)}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono tracking-wide bg-surface-raised border border-border-subtle text-secondary">${j(t.tag||`Demo`)}</span>
                </div>
                <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${j(t.description||``)}</span>
                <span class="font-mono text-[11px] text-muted mt-1 flex items-center gap-1">
                    <span class="material-symbols-outlined text-[13px]">dataset</span>
                    ${j(t.pdbIds.join(` + `))}
                </span>
            `,n.addEventListener(`click`,()=>this.onQuickStart(t.pdbIds)),e.appendChild(n)})}async loadDashboardData(){this.element&&await Promise.all([this._loadEngineHealth(),this._loadMemoryCard(),this._loadStatsCards(),this._loadRecentActivity()])}async _loadEngineHealth(){let e=this.element?.querySelector(`#dashboard-engine-status`);if(e)try{let t=await v();t.mustang_installed?(e.textContent=`Mustang (${t.mustang_backend===`wsl`?`WSL`:`Native`})`,e.className=`font-mono text-success font-semibold`):(e.textContent=`Mustang Unavailable`,e.className=`font-mono text-warning font-semibold`)}catch{e.textContent=`Offline / Unreachable`,e.className=`font-mono text-error font-semibold`}}async _loadMemoryCard(){let e=this.element?.querySelector(`#dashboard-memory-status`);if(e)try{let t=await tt();t.ram_mb&&(e.textContent=`${t.ram_mb.toFixed(1)} MB`)}catch{}}async _loadStatsCards(){try{let e=await lt();this.element.querySelector(`#stat-total-runs`).textContent=e.total_runs??0,this.element.querySelector(`#stat-total-proteins`).textContent=e.total_proteins_analyzed??0,this.element.querySelector(`#stat-cache-size`).textContent=`${e.cache_size_mb??0} MB`}catch(e){console.error(`Failed to load dashboard stats:`,e)}}async _loadRecentActivity(){let e=this.element.querySelector(`#dashboard-recent-runs`);try{let t=(await at(op,0)).runs||[];if(t.length===0){e.innerHTML=``;let t=document.createElement(`div`);t.className=`flex flex-col items-center gap-2 py-8 text-center text-secondary font-body-sm`;let n=document.createElement(`span`);n.textContent=`No past alignment sessions yet - head to the Workspace tab to add structures and run one.`,t.appendChild(n);let r=document.createElement(`button`);r.type=`button`,r.className=`font-label-sm text-label-sm text-accent hover:underline`,r.textContent=`Go to Workspace`,r.addEventListener(`click`,()=>this.onGoToWorkspace()),t.appendChild(r),e.appendChild(t);return}e.innerHTML=``,t.forEach(t=>{let n;try{n=typeof t.pdb_ids==`string`?JSON.parse(t.pdb_ids):t.pdb_ids}catch{n=[t.pdb_ids]}let r=(t.metadata?.run_type||`compare`)===`discover`?`Discover`:`Compare`,i=document.createElement(`div`);i.className=`flex justify-between items-center py-3 border-b border-border-subtle hover:bg-surface-raised transition-colors cursor-pointer group px-2 -mx-2 rounded-md`,i.innerHTML=`
                    <div class="flex items-center gap-4">
                        <span class="px-1.5 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[10px] text-secondary uppercase" data-field="type"></span>
                        <span class="font-body-sm font-bold text-primary group-hover:text-accent font-mono" data-field="id"></span>
                        <div class="flex gap-1" data-field="pids"></div>
                    </div>
                    <span class="font-label-sm text-[10px] text-secondary" data-field="timestamp"></span>
                `,i.querySelector(`[data-field="type"]`).textContent=r,i.querySelector(`[data-field="id"]`).textContent=t.id,i.querySelector(`[data-field="timestamp"]`).textContent=t.timestamp;let a=i.querySelector(`[data-field="pids"]`);n.forEach(e=>{let t=document.createElement(`span`);t.className=`px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary`,t.textContent=e,a.appendChild(t)}),i.addEventListener(`click`,()=>this.onReloadRun(t)),e.appendChild(i)})}catch(t){console.error(`Failed to load recent activity:`,t),e.innerHTML=`
                <div class="text-center py-8 text-error font-body-sm">
                    Failed to retrieve recent activity.
                </div>
            `}}},cp=[{value:`auto`,label:`Auto-detect (Recommended)`},{value:`native`,label:`Native`},{value:`wsl`,label:`WSL (Windows Subsystem for Linux)`}],lp=[`cartoon`,`stick`,`sphere`,`line`],up=[{value:`viridis`,label:`Viridis (Default)`},{value:`plasma`,label:`Plasma`},{value:`inferno`,label:`Inferno`},{value:`magma`,label:`Magma`},{value:`cividis`,label:`Cividis`},{value:`RdBu_r`,label:`Red-Blue (Divergent)`},{value:`RdYlBu_r`,label:`Sunset / RdYlBu`},{value:`Spectral_r`,label:`Spectral`}],dp=class{element=null;settings=null;isSharedView=!1;_isSubmitting=!1;constructor(e={}){this.onSettingsUpdated=e.onSettingsUpdated||null,this.isSharedView=!!e.isSharedView}render(){let e=document.createElement(`div`);return e.className=`editorial-section`,e.id=`tab-settings-container`,e.innerHTML=`
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — System Configuration</span>
                    <h2 class="section-title">Settings</h2>
                </div>
                <div class="section-caption border-l-2 border-tertiary text-tertiary pl-3">Changes affect every user of this deployment, and take effect on the next alignment/download - not any run already in progress.</div>
            </header>

            <div class="section-body flex flex-col gap-8">
                <div id="settings-loading" class="text-center py-8 text-secondary font-body-sm flex flex-col items-center gap-3">
                    <span><span class="animate-spin material-symbols-outlined text-[18px] align-middle">sync</span> Loading settings...</span>
                </div>
                <div id="settings-form" class="hidden flex-col gap-8">
                    ${this.isSharedView?`<div class="p-3 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-secondary">Shared session view — server configuration cannot be modified from a shared link.</div>`:``}
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-8">
                        <div class="flex flex-col gap-4">
                            <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Mustang execution</span>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Execution backend</span>
                                <select id="setting-mustang-backend" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary">
                                    ${cp.map(e=>`<option value="${e.value}">${e.label}</option>`).join(``)}
                                </select>
                            </label>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Execution timeout (seconds)</span>
                                <input id="setting-mustang-timeout" type="number" min="60" max="3600" step="60" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary" />
                            </label>
                        </div>

                        <div class="flex flex-col gap-4">
                            <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Limits &amp; performance</span>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Max proteins per run</span>
                                <input id="setting-max-proteins" type="number" min="2" max="100" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary" />
                            </label>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Max PDB file size (MB)</span>
                                <input id="setting-max-file-size" type="number" min="10" max="2000" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary" />
                                <span class="font-body-sm text-[11px] text-muted">Cloud free-tier (512 MB RAM) recommended ceiling: &le; 25 MB (~200k atoms). Local Docker/Desktop handles 200+ MB mmCIF assemblies.</span>
                            </label>
                        </div>
                    </div>

                    <div class="flex flex-col gap-4 border-t border-border pt-6">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Visualization</span>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Heatmap colormap</span>
                                <select id="setting-heatmap-colormap" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary">
                                    ${up.map(e=>`<option value="${e.value}">${e.label}</option>`).join(``)}
                                </select>
                            </label>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Default 3D style</span>
                                <select id="setting-viewer-style" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary">
                                    ${lp.map(e=>`<option value="${e}">${e}</option>`).join(``)}
                                </select>
                            </label>
                        </div>
                    </div>

                    <div id="settings-feedback" class="font-body-sm"></div>

                    <div class="flex gap-3 border-t border-border pt-6">
                        <button id="settings-save-btn" class="btn-primary py-2 px-4 rounded-md font-label-md text-label-md disabled:opacity-50 disabled:cursor-not-allowed" ${this.isSharedView?`disabled`:``}>Save Changes</button>
                        <button id="settings-reset-btn" class="btn-secondary py-2 px-4 rounded-md font-label-md text-label-md disabled:opacity-50 disabled:cursor-not-allowed" ${this.isSharedView?`disabled`:``}>Restore Defaults</button>
                    </div>
                </div>
            </div>
        `,this.element=e,this.setupEventListeners(),this.loadSettings(),e}setupEventListeners(){this.element.querySelector(`#settings-save-btn`).addEventListener(`click`,()=>this.save()),this.element.querySelector(`#settings-reset-btn`).addEventListener(`click`,()=>this.reset())}async loadSettings(){let e=this.element?.querySelector(`#settings-loading`);e&&(e.innerHTML=`<span><span class="animate-spin material-symbols-outlined text-[18px] align-middle">sync</span> Loading settings...</span>`);try{this.settings=await ci(),this.populateForm(),e?.classList.add(`hidden`),this.element.querySelector(`#settings-form`).classList.remove(`hidden`),this.element.querySelector(`#settings-form`).classList.add(`flex`)}catch(t){if(console.error(`Failed to load settings:`,t),e){e.innerHTML=``;let t=document.createElement(`span`);t.className=`text-error`,t.textContent=`Failed to load settings.`;let n=document.createElement(`button`);n.type=`button`,n.id=`settings-retry-btn`,n.className=`btn-secondary py-1 px-3 rounded-md font-label-sm text-label-sm`,n.textContent=`Retry`,n.addEventListener(`click`,()=>{this.loadSettings()}),e.appendChild(t),e.appendChild(n)}}}_syncControlStates(){if(!this.element)return;let e=this.isSharedView||this._isSubmitting;this.element.querySelectorAll(`#settings-form input, #settings-form select, #settings-save-btn, #settings-reset-btn`).forEach(t=>{t.disabled=e})}populateForm(){let e=this.settings;this.element.querySelector(`#setting-mustang-backend`).value=e.mustang_backend,this.element.querySelector(`#setting-mustang-timeout`).value=e.mustang_timeout,this.element.querySelector(`#setting-max-proteins`).value=e.max_proteins,this.element.querySelector(`#setting-max-file-size`).value=e.max_file_size_mb,this.element.querySelector(`#setting-heatmap-colormap`).value=e.heatmap_colormap,this.element.querySelector(`#setting-viewer-style`).value=e.viewer_default_style,this._syncControlStates()}_validateFormValues(e){return!Number.isInteger(e.mustang_timeout)||e.mustang_timeout<60||e.mustang_timeout>3600?`Execution timeout must be between 60 and 3600 seconds.`:!Number.isInteger(e.max_proteins)||e.max_proteins<2||e.max_proteins>100?`Max proteins per run must be between 2 and 100.`:!Number.isInteger(e.max_file_size_mb)||e.max_file_size_mb<10||e.max_file_size_mb>2e3?`Max PDB file size must be between 10 and 2000 MB.`:null}readForm(){return{mustang_backend:this.element.querySelector(`#setting-mustang-backend`).value,mustang_timeout:Number.parseInt(this.element.querySelector(`#setting-mustang-timeout`).value,10),max_proteins:Number.parseInt(this.element.querySelector(`#setting-max-proteins`).value,10),max_file_size_mb:Number.parseInt(this.element.querySelector(`#setting-max-file-size`).value,10),heatmap_colormap:this.element.querySelector(`#setting-heatmap-colormap`).value,viewer_default_style:this.element.querySelector(`#setting-viewer-style`).value}}showFeedback(e,t){let n=this.element.querySelector(`#settings-feedback`);n.textContent=e,n.className=`font-body-sm ${t?`text-error`:`text-success`}`}async save(){if(this.isSharedView||this._isSubmitting)return;let e=this.readForm(),t=this._validateFormValues(e);if(t)this.showFeedback(t,!0);else{this._isSubmitting=!0,this._syncControlStates();try{this.settings=await li(e),this.populateForm(),this.onSettingsUpdated&&this.onSettingsUpdated(this.settings),this.showFeedback(`Settings saved successfully.`,!1)}catch(e){console.error(`Failed to save settings:`,e),this.showFeedback(e.message||`Failed to save settings.`,!0)}finally{this._isSubmitting=!1,this._syncControlStates()}}}async reset(){if(!(this.isSharedView||this._isSubmitting)){this._isSubmitting=!0,this._syncControlStates();try{this.settings=await ui(),this.populateForm(),this.onSettingsUpdated&&this.onSettingsUpdated(this.settings),this.showFeedback(`Defaults restored.`,!1)}catch(e){console.error(`Failed to reset settings:`,e),this.showFeedback(e.message||`Failed to reset settings.`,!0)}finally{this._isSubmitting=!1,this._syncControlStates()}}}};function em(e){let t=document.activeElement,n=e=>{e.key===`Escape`&&(e.preventDefault(),r())},r=()=>{document.removeEventListener(`keydown`,n),e.remove(),t?.focus?.()};document.addEventListener(`keydown`,n),e.querySelector(`#close-export-modal-btn`)?.addEventListener(`click`,r),e.querySelector(`#dismiss-export-modal-btn`)?.addEventListener(`click`,r),e.addEventListener(`click`,t=>{t.target===e&&r()}),e.querySelector(`#close-export-modal-btn`)?.focus()}function tm(e,t,n){e&&e.addEventListener(`click`,async()=>{try{if(!navigator.clipboard?.writeText)throw Error(`Clipboard API unavailable`);await navigator.clipboard.writeText(t),e.textContent=`Copied!`,setTimeout(()=>{e.isConnected&&(e.textContent=n)},2e3)}catch{W(`Could not copy automatically — select the text and press Cmd/Ctrl+C.`,`warning`)}})}function nm(e,t){let n=e.length>0?e.join(`, `):`target structures`;return t?`Multiple structural alignment and superposition of ${n} were performed in StructScope using MUSTANG v3.2.3 (Konagurthu et al., Proteins 2006) with independent pairwise TM-score normalization via tmtools (Zhang & Skolnick, NAR 2005) and interactive WebGL molecular visualization rendered in 3Dmol.js (Rego & Koes, Bioinformatics 2015). Functional domain and clinical variant annotations were aggregated via Foldseek, InterPro, SIFTS, and ClinVar.`:`Three-dimensional structural inspection, pocket geometry analysis, and biophysical annotation of ${n} were performed in StructScope using BioPython (Cock et al., Bioinformatics 2009) and 3Dmol.js WebGL molecular rendering (Rego & Koes, Bioinformatics 2015), with domain and clinical annotations cross-referenced against InterPro, SIFTS, ChEMBL, and ClinVar.`}var rm=[{key:`summary`,label:`Executive Overview`,description:`Global RMSD, TM-score, Mustang sequence identity, and alignment length.`,defaultChecked:!0},{key:`insights`,label:`Structural Insights`,description:`Plain-English biochemical findings, fold classification, and secondary structure.`,defaultChecked:!0},{key:`heatmap`,label:`Pairwise RMSD Heatmap`,description:`Color-coded all-against-all structural deviation matrix.`,defaultChecked:!0},{key:`tree`,label:`Phylogenetic Tree`,description:`Neighbor-joining hierarchical tree diagram derived from structural distances.`,defaultChecked:!0},{key:`matrix`,label:`Numerical Metric Matrix`,description:`Raw pairwise distance table and detailed chain-by-chain stats.`,defaultChecked:!0}],im={executive:{label:`Executive Summary`,icon:`summarize`,badge:`1-Page`,description:`Compact high-level overview with key alignment metrics and structural insights.`,sections:[`summary`,`insights`]},appendix:{label:`Full Publication Appendix`,icon:`library_books`,badge:`Complete`,description:`Everything included: complete figures, phylogenetic tree, and all matrices.`,sections:[`summary`,`insights`,`heatmap`,`tree`,`matrix`]},drugDiscovery:{label:`Drug Discovery Brief`,icon:`science`,badge:`Focused`,description:`Targeted overview focusing on summary metrics and pairwise deviation matrix.`,sections:[`summary`,`matrix`]}};function am({runId:e,selectedPDBs:t=[],onCaptureHiDpiPng:n=null}){let r=document.getElementById(`export-studio-modal`);r&&r.remove();let i=document.createElement(`div`);if(i.id=`export-studio-modal`,i.className=`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm transition-opacity duration-200`,!e&&t.length===0)return i.innerHTML=`
            <div role="dialog" aria-modal="true" aria-labelledby="export-empty-title" class="relative w-full max-w-lg bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-4">
                <div class="flex items-start justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-lg bg-surface-raised flex items-center justify-center text-secondary">
                            <span class="material-symbols-outlined text-[24px]">description</span>
                        </div>
                        <div>
                            <h3 id="export-empty-title" class="font-headline-sm text-headline-sm font-bold text-primary">Export Studio</h3>
                            <p class="font-body-sm text-body-sm text-secondary">No active alignment results to export.</p>
                        </div>
                    </div>
                    <button id="close-export-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close modal">
                        <span class="material-symbols-outlined text-[20px]">close</span>
                    </button>
                </div>
                <div class="p-4 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-secondary leading-relaxed">
                    Add 1 structure to export coordinates, 2× publication 3D figures, and manuscript methods, or select 2+ structures and click <strong class="text-primary">Run Alignment</strong> for full pairwise reports &amp; Jupyter notebooks.
                </div>
                <div class="flex justify-end pt-2">
                    <button id="dismiss-export-modal-btn" type="button" class="btn-primary px-4 py-2 rounded-md font-label-md text-label-md">
                        Understood
                    </button>
                </div>
            </div>
        `,document.body.appendChild(i),em(i),i;if(!e&&t.length>0){let e=nm(t,!1);return i.innerHTML=`
            <div role="dialog" aria-modal="true" aria-labelledby="export-single-title" class="relative w-full max-w-xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
                <div class="flex items-start justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
                            <span class="material-symbols-outlined text-[24px]">deployed_code</span>
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h3 id="export-single-title" class="font-headline-sm text-headline-sm font-bold text-primary">Structure &amp; Figure Export Studio</h3>
                                <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent uppercase font-semibold">Single / Pre-Align</span>
                            </div>
                            <p class="font-body-sm text-body-sm text-secondary">${j(t.join(`, `))}</p>
                        </div>
                    </div>
                    <button id="close-export-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close modal">
                        <span class="material-symbols-outlined text-[20px]">close</span>
                    </button>
                </div>
                <div class="flex flex-col gap-2">
                    <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Coordinate Files &amp; High-DPI Figure</span>
                    <div class="flex flex-wrap gap-2">
                        ${t.map(e=>`
                            <a href="${en(e,void 0,!0)}" download="${j(e)}.pdb" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-2 rounded-md font-mono text-[12px] inline-flex items-center gap-1.5">
                                <span class="material-symbols-outlined text-[16px] text-accent">download</span>
                                <span>Download ${j(e)}</span>
                            </a>
                        `).join(``)}
                        ${n?`
                            <button type="button" id="export-single-hidpi-btn" class="btn-primary px-3 py-2 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1.5">
                                <span class="material-symbols-outlined text-[16px]">high_quality</span>
                                <span>Capture 2× Publication PNG</span>
                            </button>
                        `:``}
                    </div>
                </div>
                <div class="flex flex-col gap-1.5 pt-2 border-t border-border">
                    <div class="flex items-center justify-between">
                        <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Manuscript Methods Paragraph</span>
                        <button type="button" id="copy-methods-btn" class="text-accent hover:underline font-label-sm text-[11px]">Copy Text</button>
                    </div>
                    <p id="export-methods-text" class="p-3 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-[11px] text-secondary leading-relaxed select-all">${j(e)}</p>
                </div>
                <p class="font-body-sm text-[11px] text-muted">Tip: Add 2+ structures and click <strong class="text-secondary">Run Structural Alignment</strong> to unlock pairwise PDF reports, Jupyter notebooks, and PyMOL/ChimeraX scripts.</p>
                <div class="flex justify-end pt-2 border-t border-border">
                    <button id="dismiss-export-modal-btn" type="button" class="btn-secondary px-4 py-2 rounded-md font-label-md text-label-md">Done</button>
                </div>
            </div>
        `,document.body.appendChild(i),em(i),i.querySelector(`#export-single-hidpi-btn`)?.addEventListener(`click`,()=>{n()}),tm(i.querySelector(`#copy-methods-btn`),e,`Copy Text`),i}let a=t.length>0?t.join(`, `):`Aligned Structures`;i.innerHTML=`
        <div role="dialog" aria-modal="true" aria-labelledby="export-run-title" class="relative w-full max-w-3xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <!-- Header -->
            <div class="flex items-start justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
                        <span class="material-symbols-outlined text-[24px]">description</span>
                    </div>
                    <div>
                        <div class="flex items-center gap-2">
                            <h3 id="export-run-title" class="font-headline-sm text-headline-sm font-bold text-primary">Custom Report &amp; Export Studio</h3>
                            <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-success/20 text-success border border-success/30 uppercase font-semibold">Active Run</span>
                        </div>
                        <p class="font-body-sm text-body-sm text-secondary">
                            Run: <span class="font-mono text-primary">${j(e)}</span> &middot; ${j(a)}
                        </p>
                    </div>
                </div>
                <button id="close-export-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close modal">
                    <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
            </div>

            <!-- Presets Section -->
            <div class="flex flex-col gap-2">
                <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">1-Click Presets</span>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    ${Object.entries(im).map(([e,t])=>`
                        <button type="button" data-preset="${e}" class="preset-btn p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent hover:bg-surface-raised/80 transition-all text-left flex flex-col gap-1.5 group cursor-pointer">
                            <div class="flex items-center justify-between">
                                <span class="material-symbols-outlined text-[20px] text-accent">${t.icon}</span>
                                <span class="px-1.5 py-0.5 rounded text-[9px] font-mono bg-accent-muted text-accent font-semibold">${t.badge}</span>
                            </div>
                            <span class="font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">${t.label}</span>
                            <span class="font-body-sm text-[11px] text-secondary leading-snug">${t.description}</span>
                        </button>
                    `).join(``)}
                </div>
            </div>

            <!-- Sections Customizer -->
            <div class="flex flex-col gap-2 pt-2 border-t border-border">
                <div class="flex items-baseline justify-between">
                    <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Report Figures &amp; Sections</span>
                    <button id="toggle-all-sections-btn" type="button" class="font-body-sm text-[11px] text-accent hover:underline">Deselect All</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${rm.map(e=>`
                        <label class="flex items-start gap-2.5 p-2.5 rounded-lg bg-surface-raised border border-border-subtle cursor-pointer hover:border-border transition-colors">
                            <input type="checkbox" data-section="${e.key}" class="export-section-checkbox mt-0.5 rounded border-border text-accent focus:ring-accent" ${e.defaultChecked?`checked`:``}>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">${e.label}</span>
                                <span class="font-body-sm text-[11px] text-secondary leading-snug">${e.description}</span>
                            </div>
                        </label>
                    `).join(``)}
                </div>
            </div>

            <!-- Export Actions Grid -->
            <div class="flex flex-col gap-2 pt-2 border-t border-border">
                <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Export Formats</span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <!-- Custom HTML / PDF Report -->
                    <button id="export-html-report-btn" type="button" class="btn-primary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px]">print</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold">Custom Report (HTML / PDF)</span>
                                <span class="text-[11px] opacity-80">Renders selected sections for browser print &amp; PDF</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px]">open_in_new</span>
                    </button>

                    <!-- Full Publication ZIP -->
                    <a id="export-zip-btn" href="${ln(e)}" target="_blank" rel="noopener noreferrer" class="btn-secondary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px] text-accent">folder_zip</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">Complete ZIP Bundle</span>
                                <span class="font-body-sm text-[11px] text-secondary">All PDBs, FASTAs, matrices &amp; figures</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px] text-secondary">download</span>
                    </a>

                    <!-- Jupyter Notebook -->
                    <a id="export-ipynb-btn" href="${an(e)}" target="_blank" rel="noopener noreferrer" class="btn-secondary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px] text-accent">terminal</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">Jupyter Notebook (.ipynb)</span>
                                <span class="font-body-sm text-[11px] text-secondary">Interactive runnable Python analysis</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px] text-secondary">download</span>
                    </a>

                    <!-- RMSD CSV -->
                    <a id="export-csv-btn" href="${sn(e)}" target="_blank" rel="noopener noreferrer" class="btn-secondary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px] text-accent">table_chart</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">Pairwise RMSD Matrix (CSV)</span>
                                <span class="font-body-sm text-[11px] text-secondary">Raw numerical distance dataset</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px] text-secondary">download</span>
                    </a>
                </div>

                <!-- Secondary Session Scripts -->
                <div class="flex flex-wrap items-center gap-2 pt-1 text-label-sm">
                    <span class="font-body-sm text-[11px] text-secondary mr-1">Molecular Viewers:</span>
                    <a id="export-pymol-btn" href="${dn(e)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-primary hover:border-accent text-[11px] font-mono flex items-center gap-1 transition-colors">
                        <span class="material-symbols-outlined text-[14px] text-accent">code</span>
                        PyMOL (.pml)
                    </a>
                    <a id="export-chimerax-btn" href="${er(e)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-primary hover:border-accent text-[11px] font-mono flex items-center gap-1 transition-colors">
                        <span class="material-symbols-outlined text-[14px] text-accent">code</span>
                        ChimeraX (.cxc)
                    </a>
                    <a id="export-citations-btn" href="${on(e)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-primary hover:border-accent text-[11px] font-mono flex items-center gap-1 transition-colors ml-auto">
                        <span class="material-symbols-outlined text-[14px] text-accent">format_quote</span>
                        Citations (BibTeX)
                    </a>
                </div>
            </div>

            <!-- Auto-Generated Manuscript Methods & Citations -->
            <div class="flex flex-col gap-1.5 pt-2 border-t border-border">
                <div class="flex items-center justify-between">
                    <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Auto-Generated Manuscript Methods</span>
                    <button type="button" id="copy-methods-btn" class="text-accent hover:underline font-label-sm text-[11px]">Copy Methods</button>
                </div>
                <p id="export-methods-text" class="p-2.5 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-[11px] text-secondary leading-relaxed select-all">${j(nm(t,!0))}</p>
            </div>

            <!-- Footer -->
            <div class="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <button id="dismiss-export-modal-btn" type="button" class="btn-secondary px-4 py-2 rounded-md font-label-md text-label-md">
                    Done
                </button>
            </div>
        </div>
    `,document.body.appendChild(i),em(i),tm(i.querySelector(`#copy-methods-btn`),nm(t,!0),`Copy Methods`);let o=()=>{let e=i.querySelectorAll(`.export-section-checkbox:checked`);return Array.from(e).map(e=>e.dataset.section)},s=i.querySelector(`#toggle-all-sections-btn`),c=i.querySelector(`#export-html-report-btn`),l=()=>{let e=Array.from(i.querySelectorAll(`.export-section-checkbox`)),t=e.filter(e=>e.checked).length,n=e.length>0&&t===e.length;s&&(s.textContent=n?`Deselect All`:`Select All`),c&&(c.disabled=t===0,c.title=t===0?`Select at least one report section first`:``);let r=new Set(e.filter(e=>e.checked).map(e=>e.dataset.section));i.querySelectorAll(`.preset-btn`).forEach(e=>{let t=im[e.dataset.preset],n=t?.sections.length===r.size&&t.sections.every(e=>r.has(e));e.classList.toggle(`border-accent`,n),e.classList.toggle(`bg-accent/10`,n)})};return i.querySelectorAll(`.export-section-checkbox`).forEach(e=>{e.addEventListener(`change`,l)}),i.querySelectorAll(`.preset-btn`).forEach(e=>{e.addEventListener(`click`,()=>{let t=im[e.dataset.preset];t&&(i.querySelectorAll(`.export-section-checkbox`).forEach(e=>{e.checked=t.sections.includes(e.dataset.section)}),l())})}),s&&s.addEventListener(`click`,()=>{let e=i.querySelectorAll(`.export-section-checkbox`),t=Array.from(e).every(e=>e.checked);e.forEach(e=>{e.checked=!t}),l()}),c&&c.addEventListener(`click`,()=>{let t=o();if(t.length===0)return;let n=nn(e,t);window.open(n,`_blank`)}),l(),i}var om=class e{static MAX_PROTEINS=20;_standaloneLigandToken=0;constructor(){this.selectedPDBs=[],this.chainSelections={},this.pdbMetadata={},this.currentRunId=null,this.activeTab=`workspace`,this.currentLigands=[],this.isAligning=!1,this.maxProteins=e.MAX_PROTEINS,this.heatmapFig=null,this.treeFig=null,this.ramachandranStats=null,this.secondaryStructureStats=null,this.tmScoreDf=null,this.rmsdDf=null;let t=new URLSearchParams(window.location.search);this.sharedRunId=t.get(`shared_run`),this.isSharedView=!!this.sharedRunId,this.isSharedView&&t.get(`api_key`)&&i(t.get(`api_key`)),this.topBar=new so({onTabChange:e=>this.switchTab(e),onExportData:()=>this.exportData(),onNewWorkspace:()=>this.resetWorkspace()}),this.viewer3D=new cc({onAtomSelect:e=>{e&&this.sequenceTab&&this.sequenceTab.highlightColumnByResidue(e.chain,e.resi)},onQuickPreviewPdb:e=>{this.addPDB(e)},onFetchClinvar:(e,t,n,r)=>nr(e,t,n,r)}),this.workspaceTab=new ed({selectedPDBs:this.selectedPDBs,chainSelections:this.chainSelections,pdbMetadata:this.pdbMetadata,onAddPDB:e=>this.addPDB(e),onAddManyPDBs:e=>this.addManyPDBs(e),onUploadStructure:e=>this.uploadStructure(e),onPredictFromSequence:e=>this.predictFromSequence(e),onRemovePDB:e=>this.removePDB(e),onChainSelection:(e,t)=>{this.chainSelections[e]=t,!this.currentRunId&&this.viewer3D.structures[0]?.pdbId===e&&this.viewer3D.focusSingleChain(t)},onRunAlignment:()=>this.executeAlignment(),onQuickStart:e=>this.loadQuickStart(e),onPreviewIn3D:(e,t)=>{this.viewer3D.loadSingleStructure(e,t),this._refreshStandaloneLigands(e)},onAddHitWithChain:(e,t)=>this.addHitWithChain(e,t),onSuperimposeTopHits:(e,t)=>this.superimposeDiscoveryHits(e,t),onSearchByText:e=>b(e),onStartStoryTour:e=>{this.startStoryTour(e)},isSharedView:this.isSharedView}),this.ligandTab=new ud({selectedPDBs:this.selectedPDBs,currentRunId:this.currentRunId,onGoToWorkspace:()=>this.switchTab(`workspace`),onSwitchStructure:e=>{!this.currentRunId&&e&&this.viewer3D.loadSingleStructure(e,this.chainSelections[e])},onLigandSelected:(e,t,n,r)=>{t?this.viewer3D.showLigandBindingSite(e,t,n,r):this.viewer3D.resetCartoonStyles()},onResidueSelected:(e,t,n,r)=>{this.viewer3D.highlightResidue(e,t,n,r)}}),this.sequenceTab=new rf({onHighlightResidues:e=>this.viewer3D.highlightResidues(e),onOpenExportStudio:()=>this.exportData(),onGoToWorkspace:()=>this.switchTab(`workspace`)}),this.analyticsTab=new tp({onHighlightResidues:e=>this.viewer3D.highlightResidues(e),onColorSchemeRequest:e=>this.viewer3D.setColorScheme(e),onGoToWorkspace:()=>this.switchTab(`workspace`)}),this.clustersTab=new np({onGoToWorkspace:()=>this.switchTab(`workspace`)}),this.comparisonTab=new rp({onGoToWorkspace:()=>this.switchTab(`workspace`),isSharedView:this.isSharedView}),this.historyPanel=new ap({onReloadRun:e=>this.reloadPastRun(e),onGoToWorkspace:()=>this.switchTab(`workspace`),isSharedView:this.isSharedView}),this.dashboardTab=new sp({onReloadRun:e=>this.reloadPastRun(e),onQuickStart:e=>this.loadQuickStart(e),onStartStoryTour:e=>{this.startStoryTour(e)},onGoToWorkspace:()=>this.switchTab(`workspace`)}),this.settingsTab=new dp({isSharedView:this.isSharedView,onSettingsUpdated:e=>{e?.viewer_default_style&&this.viewer3D.setDefaultStyle(e.viewer_default_style),typeof e?.max_proteins==`number`&&e.max_proteins>0&&(this.maxProteins=e.max_proteins,this.workspaceTab.setMaxProteins?.(e.max_proteins))}})}render(e){e.innerHTML=``;let t=document.createElement(`div`);if(t.className=`flex flex-col h-screen overflow-hidden bg-bg text-primary`,t.appendChild(this.topBar.render()),this.isSharedView){let e=document.createElement(`div`);e.id=`shared-view-banner`,e.className=`bg-accent/10 border-b border-accent/30 px-4 py-2 flex flex-wrap items-center justify-center gap-3 font-body-sm text-body-sm text-primary shrink-0`,e.innerHTML=`
                <span>Viewing a shared run — read-only mode.</span>
                <button type="button" id="shared-clone-editable-btn" class="px-2.5 py-0.5 rounded bg-surface border border-accent/40 text-accent hover:bg-surface-raised font-label-sm text-[11px] transition-colors">Unlock Editable Copy</button>
            `,t.appendChild(e)}let n=document.createElement(`div`);n.className=`flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden max-w-[1680px] mx-auto w-full px-2 sm:px-4 lg:px-6`;let r=document.createElement(`div`);r.id=`tab-content-pane`,r.className=`relative z-10 flex-1 min-w-0 lg:overflow-y-auto px-4 lg:px-6 py-4 lg:py-5`;let i=document.createElement(`div`);i.id=`viewer-column`,i.className=`relative z-30 w-full lg:w-[520px] xl:w-[600px] 2xl:w-[660px] shrink-0 flex flex-col min-h-[380px] lg:min-h-0 lg:h-full py-3 px-2 lg:py-4 lg:pl-3 lg:pr-0`,i.appendChild(this.viewer3D.render()),n.appendChild(r),n.appendChild(i),t.appendChild(n);let a=document.createElement(`footer`);a.id=`app-footer`,a.className=`shrink-0 border-t border-border-subtle bg-surface px-4 lg:px-6 py-1.5 text-[11px] font-mono text-secondary`,a.innerHTML=`
            <div class="max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                    <span class="font-semibold text-primary">StructScope</span>
                    <span class="text-muted">&middot;</span>
                    <span class="text-muted">MUSTANG · 3Dmol.js · Foldseek · RCSB PDB</span>
                </div>
                <div class="flex items-center gap-3">
                    <button type="button" id="footer-glossary-btn" class="hover:text-accent transition-colors">Lab Guide</button>
                    <button type="button" id="footer-shortcuts-btn" class="hover:text-accent transition-colors">Shortcuts (?)</button>
                    <button type="button" id="footer-desktop-btn" class="hover:text-accent transition-colors">Desktop Edition</button>
                    <a href="https://github.com/voidomin/AlignX" target="_blank" rel="noopener noreferrer" class="hover:text-accent transition-colors">GitHub</a>
                </div>
            </div>
        `,t.appendChild(a),e.appendChild(t),a.querySelector(`#footer-glossary-btn`)?.addEventListener(`click`,()=>N()),a.querySelector(`#footer-shortcuts-btn`)?.addEventListener(`click`,()=>oa()),a.querySelector(`#footer-desktop-btn`)?.addEventListener(`click`,()=>ra()),t.querySelector(`#shared-clone-editable-btn`)?.addEventListener(`click`,()=>this.unlockSharedEditableMode()),this.viewer3D.init3Dmol(),this.updateTabContentPane(),this.setupGlobalKeyboardShortcuts(),this._applySavedViewerDefaults(),this.isSharedView?this.loadSharedRun():this.loadChainsMetadata()}_handleShortcutKey(e,t){let n=e.key.toLowerCase();if(n===`?`||n===`/`&&e.shiftKey)return oa(),!0;let r={h:()=>N(),r:()=>this.viewer3D?.resetView?this.viewer3D.resetView():this.viewer3D?.setCameraPreset(`center`),s:()=>this.viewer3D?.toggleSpin(),m:()=>this.viewer3D?.toggleMeasureMode(),f:()=>this.viewer3D?.element?.querySelector(`#btn-toggle-fullscreen`)?.click()};if(r[n])return r[n](),!0;let i=Number.parseInt(e.key,10),a=i>=1&&i<=9?t[i-1]:null;return a?(this.switchTab(a),!0):!1}setupGlobalKeyboardShortcuts(){let e=[`workspace`,`ligands`,`sequence`,`analytics`,`clusters`,`comparison`,`history`,`dashboard`,`settings`];window.addEventListener(`keydown`,t=>{if(t.ctrlKey||t.metaKey||t.altKey||document.querySelector(`#shortcuts-modal-overlay, #rosetta-glossary-modal, #export-studio-modal, #desktop-download-modal, #structscope-confirm-modal`))return;let n=t.target?.tagName;n===`INPUT`||n===`TEXTAREA`||n===`SELECT`||t.target?.isContentEditable||this._handleShortcutKey(t,e)&&t.preventDefault()})}async loadSharedRun(){try{let e=await rt(this.sharedRunId);await this.reloadPastRun(e)}catch(e){console.error(`Failed to load shared run:`,e);let t=document.getElementById(`shared-view-banner`);t&&(t.innerText=`Couldn't load this shared run: ${e.message}`)}}buildAnalyticsStructures(){return this.selectedPDBs.map(e=>({pdbId:e,chain:this.chainSelections[e]}))}buildStructuralStats(){return{ramachandran:this.ramachandranStats,secondaryStructure:this.secondaryStructureStats,tmScoreMatrix:this.tmScoreDf}}updateTabContentPane(){let e=document.getElementById(`tab-content-pane`);e&&(e.innerHTML=``,e.className=`relative z-10 flex-1 min-w-0 lg:overflow-y-auto px-4 lg:px-6 py-4 lg:py-5 animate-tab-fade`,this.activeTab===`dashboard`?e.appendChild(this.dashboardTab.render()):this.activeTab===`workspace`?e.appendChild(this.workspaceTab.render()):this.activeTab===`ligands`?(e.appendChild(this.ligandTab.render()),this.ligandTab.updateLigands(this.currentLigands,this.currentRunId,this.selectedPDBs,this.ligandTab.pocketSimilarity)):this.activeTab===`sequence`?(e.appendChild(this.sequenceTab.render()),this.sequenceTab.updateResults(this.currentRunId,this.sequenceTab.stats)):this.activeTab===`analytics`?(e.appendChild(this.analyticsTab.render()),this.analyticsTab.updateResults(this.currentRunId,{heatmap:this.heatmapFig,tree:this.treeFig},this.buildStructuralStats(),this.analyticsTab.rmsfValues,this.analyticsTab.insights,this.analyticsTab.qualityMetrics,this.buildAnalyticsStructures())):this.activeTab===`clusters`?(e.appendChild(this.clustersTab.render()),this.clustersTab.updateResults(this.rmsdDf,this.pdbMetadata)):this.activeTab===`comparison`?(e.appendChild(this.comparisonTab.render()),this.comparisonTab.updateResults(this.currentRunId)):this.activeTab===`history`?e.appendChild(this.historyPanel.render()):this.activeTab===`settings`&&e.appendChild(this.settingsTab.render()))}switchTab(e){this.activeTab=e,this.topBar.switchTab(e),this.updateTabContentPane()}async _applySavedViewerDefaults(){try{let e=await ci();e?.viewer_default_style&&this.viewer3D.setDefaultStyle(e.viewer_default_style),typeof e?.max_proteins==`number`&&e.max_proteins>0&&(this.maxProteins=e.max_proteins,this.workspaceTab.setMaxProteins?.(e.max_proteins))}catch{}}unlockSharedEditableMode(){this.isSharedView=!1,this.workspaceTab.isSharedView=!1,this.historyPanel.isSharedView=!1,this.settingsTab.isSharedView=!1,this.comparisonTab.isSharedView=!1,document.getElementById(`shared-view-banner`)?.remove();let e=new URL(window.location.href);e.searchParams.delete(`shared_run`),window.history.replaceState({},``,e.toString()),this.updateTabContentPane(),W(`Workspace unlocked for editing.`,`info`)}clearRunResults(){this.currentRunId=null,this.heatmapFig=null,this.treeFig=null,this.ramachandranStats=null,this.secondaryStructureStats=null,this.tmScoreDf=null,this.rmsdDf=null,this.topBar.setRunActive(!1),this.sequenceTab.updateResults(null,null),this.analyticsTab.updateResults(null,null,null,null,null,null,this.buildAnalyticsStructures()),this.clustersTab.updateResults(null,this.pdbMetadata),this.comparisonTab.updateResults(null)}async loadChainsMetadata(e=[]){if(this.selectedPDBs.length===0)return!0;this.workspaceTab.setLoadingChains(!0);try{let e=await x(this.selectedPDBs);return Object.keys(e.chains).forEach(t=>{this.pdbMetadata[t]=e.chains[t],e.chains[t].chains&&e.chains[t].chains.length>0&&(this.chainSelections[t]||(this.chainSelections[t]=e.chains[t].chains[0].id))}),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),!0}catch(t){if(console.error(`Failed to load chain selection data:`,t),e.length>0){let t=new Set(e);this.selectedPDBs=this.selectedPDBs.filter(e=>!t.has(e)),e.forEach(e=>{delete this.chainSelections[e]}),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata)}return W(t.message||`Could not fetch structure coordinates — check the ID or connection.`,`error`),!1}finally{this.workspaceTab.setLoadingChains(!1)}}syncViewerToStructureCount(e=null){if(this.selectedPDBs.length===0)this.viewer3D.reset(),this.currentLigands=[],this.ligandTab.updateLigands([],null,[]);else if(!this.currentRunId){let t=e&&this.selectedPDBs.includes(e)?e:this.selectedPDBs.at(-1);this.viewer3D.loadSingleStructure(t,this.chainSelections[t]),this._refreshStandaloneLigands(t)}}async _refreshStandaloneLigands(e=null){if(this.currentRunId||this.selectedPDBs.length===0)return;let t=e&&this.selectedPDBs.includes(e)?e:this.selectedPDBs[0],n=++this._standaloneLigandToken,r;try{r=(await O(t,null,!0)).ligands||[]}catch{r=[]}n===this._standaloneLigandToken&&!this.currentRunId&&this.selectedPDBs.includes(t)&&(this.currentLigands=r,this.ligandTab.updateLigands(this.currentLigands,null,this.selectedPDBs,null,this.selectedPDBs.indexOf(t)))}async startStoryTour(e){e?.pdbId&&(this.clearRunResults(),!this.selectedPDBs.includes(e.pdbId)&&(this.selectedPDBs=[e.pdbId],this.chainSelections={},this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),!await this.loadChainsMetadata([e.pdbId]))||(this.switchTab(`workspace`),await this.viewer3D.playStoryTour(e),this._refreshStandaloneLigands(e.pdbId)))}async addPDB(e){if(e=e.toUpperCase().trim(),!m(e))return;if(this.selectedPDBs.includes(e)){this.viewer3D.loadSingleStructure(e,this.chainSelections[e]),this._refreshStandaloneLigands(e);return}if(this.selectedPDBs.length>=this.maxProteins){W(`Workspace limit reached (${this.maxProteins} structures max). Remove one before adding another.`,`warning`);return}let t=[...this.selectedPDBs];this.selectedPDBs.push(e),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),await this.loadChainsMetadata([e])?(this.clearRunResults(),this.syncViewerToStructureCount(e)):this.selectedPDBs.length===t.length&&this.currentRunId&&this.topBar.setRunActive(!!this.currentRunId)}async addManyPDBs(e){let t=this.maxProteins-this.selectedPDBs.length,n=e.slice(0,Math.max(t,0)),r=e.length-n.length;this.selectedPDBs.push(...n),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata);let i=!0;return n.length>0&&(i=await this.loadChainsMetadata(n)),i&&n.length>0&&(this.clearRunResults(),this.syncViewerToStructureCount(n[0])),{added:i?n:[],overCap:r}}async uploadStructure(e){if(this.selectedPDBs.length>=this.maxProteins)throw Error(`Workspace limit is ${this.maxProteins} structures.`);let t=await C(e),n=Object.keys(t.chains)[0],r=t.chains[n];this.pdbMetadata[n]=r,r.chains&&r.chains.length>0&&(this.chainSelections[n]=r.chains[0].id),this.selectedPDBs.push(n),this.clearRunResults(),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),this.syncViewerToStructureCount(n)}async predictFromSequence(e){if(this.selectedPDBs.length>=this.maxProteins)throw Error(`Workspace limit is ${this.maxProteins} structures.`);let t=await w(e),n=Object.keys(t.chains)[0],r=t.chains[n];this.pdbMetadata[n]=r,r.chains&&r.chains.length>0&&(this.chainSelections[n]=r.chains[0].id),this.selectedPDBs.push(n),this.clearRunResults(),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),this.syncViewerToStructureCount(n)}removePDB(e){this.selectedPDBs=this.selectedPDBs.filter(t=>t!==e),delete this.chainSelections[e],this.clearRunResults(),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),this.syncViewerToStructureCount()}async addHitWithChain(e,t=null){t&&!this.chainSelections[e]&&(this.chainSelections[e]=t),await this.addPDB(e)}async superimposeDiscoveryHits(e,t){if(!Array.isArray(t)||t.length===0)return;let n=(e||``).trim().toUpperCase(),r=[...n?[n]:[],...t.map(e=>e.pdbId)].slice(0,this.maxProteins);if(r.length<2)return;let i={};n&&this.chainSelections[n]&&(i[n]=this.chainSelections[n]),t.forEach(e=>{e.chain&&(i[e.pdbId]=e.chain)}),this.selectedPDBs=r,this.chainSelections=i,this.clearRunResults(),this.workspaceTab.hideDiscoveryPanel?.(),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),this.switchTab(`workspace`),await this.loadChainsMetadata(r)&&await this.executeAlignment()}async loadQuickStart(e){this.selectedPDBs=[...e],this.chainSelections={},this.clearRunResults(),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),this.switchTab(`workspace`),await this.loadChainsMetadata(e)&&this.syncViewerToStructureCount(e[0])}async executeAlignment(){if(this.selectedPDBs.length<2||this.workspaceTab.isLoadingChains)return;this.setAligningState(!0);let e=this.workspaceTab.getParameters();try{let t=await D((await T(this.selectedPDBs,this.chainSelections,e.removeWater,e.removeHeteroatoms)).job_id);if(t.status===`failed`)throw Error(t.error||`Alignment pipeline failed.`);let n=t.results;this.currentRunId=n.id,this.heatmapFig=n.heatmap_fig,this.treeFig=n.tree_fig,this.ramachandranStats=n.ramachandran_stats,this.secondaryStructureStats=n.secondary_structure_stats,this.tmScoreDf=n.tm_score_df,this.rmsdDf=n.rmsd_df,await this.viewer3D.loadSuperposition(n.id,this.selectedPDBs,this.chainSelections,n.rmsd_df);let r=this.selectedPDBs[0];this.currentLigands=[];try{let e=await O(r,n.id);this.currentLigands=e.ligands||[]}catch(e){console.warn(`Failed to load alignment ligands:`,e)}this.topBar.setRunActive(!0),this.ligandTab.updateLigands(this.currentLigands,n.id,this.selectedPDBs,n.ligand_pocket_similarity),this.sequenceTab.updateResults(n.id,n.stats),this.analyticsTab.updateResults(n.id,{heatmap:this.heatmapFig,tree:this.treeFig},this.buildStructuralStats(),n.rmsf_values,n.insights,n.quality_metrics,this.buildAnalyticsStructures()),this.clustersTab.updateResults(this.rmsdDf,this.pdbMetadata),this.switchTab(`sequence`)}catch(e){console.error(`Alignment run failed:`,e),W(`Alignment pipeline failed: ${e.message}`,`error`,7e3)}finally{this.setAligningState(!1)}}setAligningState(e){this.isAligning=e,this.workspaceTab.setAligning(e)}async reloadPastRun(e){if(!e?.metadata?.results)try{e=await rt(e.id)}catch(e){console.error(`Failed to fetch full run details:`,e),W(`Could not load saved run: ${e.message}`,`error`);return}let t={},n,r;try{t=typeof e.metadata==`string`?JSON.parse(e.metadata):e.metadata}catch{}try{n=typeof e.pdb_ids==`string`?JSON.parse(e.pdb_ids):e.pdb_ids}catch{n=[e.pdb_ids]}if(this.selectedPDBs=n,t?.run_type===`discover`){this.chainSelections={},this.clearRunResults(),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),this.switchTab(`workspace`),this.syncViewerToStructureCount(),this.workspaceTab.showSavedDiscoveryResults(t.results),this.loadChainsMetadata();return}this.currentRunId=e.id,this.chainSelections=t.chain_selection||{},t.results?(r=t.results.stats||{},this.heatmapFig=t.results.heatmap_fig||null,this.treeFig=t.results.tree_fig||null,this.ramachandranStats=t.results.ramachandran_stats||null,this.secondaryStructureStats=t.results.secondary_structure_stats||null,this.tmScoreDf=t.results.tm_score_df||null,this.rmsdDf=t.results.rmsd_df||null):(r=t.stats||{},this.heatmapFig=null,this.treeFig=null,this.ramachandranStats=null,this.secondaryStructureStats=null,this.tmScoreDf=null,this.rmsdDf=null),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),await this.viewer3D.loadSuperposition(e.id,this.selectedPDBs,this.chainSelections,this.rmsdDf),this.loadChainsMetadata();let i=this.selectedPDBs[0];this.currentLigands=[];try{let t=await O(i,e.id);this.currentLigands=t.ligands||[]}catch(e){console.error(`Failed to load ligands for past run:`,e)}this.ligandTab.updateLigands(this.currentLigands,e.id,this.selectedPDBs,t.results?t.results.ligand_pocket_similarity:null),this.sequenceTab.updateResults(e.id,r),this.analyticsTab.updateResults(e.id,{heatmap:this.heatmapFig,tree:this.treeFig},this.buildStructuralStats(),t.results?t.results.rmsf_values:null,t.results?t.results.insights:null,t.results?t.results.quality_metrics:null,this.buildAnalyticsStructures()),this.clustersTab.updateResults(this.rmsdDf,this.pdbMetadata),this.topBar.setRunActive(!0),this.switchTab(`sequence`)}async resetWorkspace(){this.isAligning?W(`An alignment is still running — please wait for it to finish before resetting.`,`warning`):await ec({title:`Reset Workspace`,message:`Clear all currently loaded structures and reset the active 3D view?`,confirmLabel:`Reset Workspace`,cancelLabel:`Keep Working`,danger:!0})&&(this.selectedPDBs=[],this.chainSelections={},this.pdbMetadata={},this.currentLigands=[],this.clearRunResults(),this.workspaceTab.updateState(this.selectedPDBs,this.chainSelections,this.pdbMetadata),this.ligandTab.updateLigands([],null,this.selectedPDBs),this.viewer3D.reset(),this.switchTab(`workspace`))}exportData(){am({runId:this.currentRunId,selectedPDBs:this.selectedPDBs,onCaptureHiDpiPng:()=>this.viewer3D.downloadScreenshot(2)})}},sm=typeof document<`u`?document.getElementById(`app`):null;sm&&new om().render(sm);