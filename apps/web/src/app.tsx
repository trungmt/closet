import { Route, Routes } from 'react-router';
import { LivenessPage } from './liveness-page.tsx';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LivenessPage />} />
    </Routes>
  );
}
