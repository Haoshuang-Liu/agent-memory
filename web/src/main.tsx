import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.js';
import { createHttpWorkbenchServices } from './services/http-workbench-services.js';
import { resolveRuntimeWorkbenchMode } from './services/runtime-mode.js';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/viz.css';

declare const __WORKBENCH_BUILD_MODE__: 'local' | 'demo' | undefined;

const runtimeMode = resolveRuntimeWorkbenchMode({
  isProd: Boolean(import.meta.env.PROD),
  mode: import.meta.env.MODE,
  envWorkbenchMode: import.meta.env.VITE_WORKBENCH_MODE,
});

const root = createRoot(document.getElementById('root')!);

// Compile-time dead-code elimination ensures read-only production builds (`--mode readonly` /
// `VITE_WORKBENCH_MODE=local`) NEVER include DemoMemoryClient, workbench-services, or demo-data.ts.
if (__WORKBENCH_BUILD_MODE__ === 'local' || runtimeMode === 'local') {
  const base = createHttpWorkbenchServices();
  if (import.meta.env.VITE_USER_MEMORY === '1') {
    void import('./LocalPersonal.js').then(({ LocalPersonal }) =>
      root.render(
        <StrictMode>
          <LocalPersonal base={base} />
        </StrictMode>,
      ),
    );
  } else
    root.render(
      <StrictMode>
        <App services={base} />
      </StrictMode>,
    );
} else {
  root.render(<p>正在加载公开披露资料…</p>);
  void Promise.all([
    import('./PersonalDemo.js'),
    import('./services/public-library.js'),
    fetch('/disclosures.json').then((r) => r.json()),
  ])
    .then(([{ PersonalDemo }, { installPublicLibrary }, pages]) => {
      installPublicLibrary(pages);
      root.render(
        <StrictMode>
          <PersonalDemo />
        </StrictMode>,
      );
    })
    .catch(() => root.render(<p>未能加载公开披露库，请检查数据包。为避免混用，不回退到虚构企业。</p>));
}
