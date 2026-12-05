import { Link } from 'react-router-dom'
import { Empty } from '../components/ui.jsx'

export default function NotFound() {
  return <Empty title="Page not found" action={<Link to="/" className="btn">Go home</Link>}>That page is out of bounds.</Empty>
}
