import {Routes,Route,Outlet} from 'react-router-dom';
import Shell from './components/Shell';
import Chatbot from './components/Chatbot';
import RequireAuth from './components/RequireAuth';
import Home from './pages/Home';
import RootRoute from './components/RootRoute';
import GuardedBooking from './components/GuardedBooking';
import {Login,Register} from './pages/Auth';
import Appointments from './pages/Appointments';
import Nearby from './pages/Nearby';
import Reminders from './pages/Reminders';
import Medicines from './pages/Medicines';
import Dashboard from './pages/Dashboard';
import HealthLog from './pages/HealthLog';
import Prescriptions from './pages/Prescriptions';
import Contact from './pages/Contact';
import Ops from './pages/Ops';
import Diagnostics from './pages/Diagnostics';
import Orders from './pages/Orders';
import Transactions from './pages/Transactions';
import Messages from './pages/Messages';
import Cart from './pages/Cart';
import Settings from './pages/Settings';
import Notifications from './pages/Notifications';
import GapMap from './pages/GapMap';
import CarePathway from './pages/CarePathway';
import CHWDashboard from './pages/CHWDashboard';
import AmbulanceDispatch from './pages/AmbulanceDispatch';

function MainLayout(){
  return <Shell><Outlet/><Chatbot/></Shell>;
}

export default function App(){
  return <Routes>
    {/* AUTH ROUTES ARE INTENTIONALLY OUTSIDE SHELL.
        This prevents the public navbar, Home page, and footer from appearing
        behind/above the login or register screen. */}
    <Route path="/login" element={<Login/>}/>
    <Route path="/register" element={<Register/>}/>

    {/* Every existing application route remains inside the original Shell. */}
    <Route element={<MainLayout/>}>
      <Route path="/" element={<RootRoute/>}/>
      <Route path="/appointments" element={<Appointments/>}/>
      <Route path="/appointments/create" element={<GuardedBooking/>}/>
      <Route path="/appointments/book" element={<GuardedBooking/>}/>
      <Route path="/nearby" element={<Nearby/>}/>
      <Route path="/reminders" element={<Reminders/>}/>
      <Route path="/medicines" element={<Medicines/>}/>
      <Route path="/cart" element={<RequireAuth><Cart/></RequireAuth>}/>
      <Route path="/dashboard" element={<RequireAuth><Dashboard/></RequireAuth>}/>
      <Route path="/health-log" element={<RequireAuth><HealthLog/></RequireAuth>}/>
      <Route path="/prescriptions" element={<RequireAuth><Prescriptions/></RequireAuth>}/>
      <Route path="/contact" element={<Contact/>}/>
      <Route path="/messages" element={<RequireAuth><Messages/></RequireAuth>}/>
      <Route path="/ambulance-dispatch" element={<RequireAuth><AmbulanceDispatch/></RequireAuth>}/>
      <Route path="/transactions" element={<RequireAuth><Transactions/></RequireAuth>}/>
      <Route path="/orders" element={<RequireAuth><Orders/></RequireAuth>}/>
      <Route path="/settings" element={<RequireAuth><Settings/></RequireAuth>}/>
      <Route path="/notifications" element={<RequireAuth><Notifications/></RequireAuth>}/>
      <Route path="/patients" element={<RequireAuth><Ops kind="patients"/></RequireAuth>}/>
      <Route path="/triage" element={<RequireAuth><Ops kind="triage"/></RequireAuth>}/>
      <Route path="/referrals" element={<RequireAuth><Ops kind="referrals"/></RequireAuth>}/>
      <Route path="/diagnostics" element={<RequireAuth><Diagnostics/></RequireAuth>}/>
      <Route path="/gap-map" element={<RequireAuth><GapMap/></RequireAuth>}/>
      <Route path="/care-pathway/:patientId" element={<RequireAuth><CarePathway/></RequireAuth>}/>
      <Route path="/chw" element={<RequireAuth><CHWDashboard/></RequireAuth>}/>
      <Route path="*" element={<Home/>}/>
    </Route>
  </Routes>;
}
