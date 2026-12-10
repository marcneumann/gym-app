import { NavLink, Route, Routes } from 'react-router-dom';
import RestTimer from './components/RestTimer';
import { ExerciseDetail, Exercises } from './pages/Exercises';
import { History, WorkoutDetail } from './pages/History';
import Stats from './pages/Stats';
import RoutineEdit from './pages/RoutineEdit';
import Training from './pages/Training';
import { useWorkout } from './store';

export default function App() {
  const { workout } = useWorkout();
  return (
    <div className="app">
      <main>
        <Routes>
          <Route path="/" element={<Training />} />
          <Route path="/uebungen" element={<Exercises />} />
          <Route path="/uebungen/:id" element={<ExerciseDetail />} />
          <Route path="/verlauf" element={<History />} />
          <Route path="/verlauf/:id" element={<WorkoutDetail />} />
          <Route path="/statistik" element={<Stats />} />
          <Route path="/vorlage/:id" element={<RoutineEdit />} />
          <Route path="*" element={<Training />} />
        </Routes>
      </main>
      <RestTimer />
      <nav className="tabbar">
        <NavLink to="/" end>🏋️<span>Training{workout ? ' •' : ''}</span></NavLink>
        <NavLink to="/uebungen">📋<span>Übungen</span></NavLink>
        <NavLink to="/verlauf">🕘<span>Verlauf</span></NavLink>
        <NavLink to="/statistik">📈<span>Statistik</span></NavLink>
      </nav>
    </div>
  );
}
