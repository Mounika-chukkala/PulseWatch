import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Not found');
  return (
    <section className="public">
      <div className="panel empty">
        <h1>Page not found</h1>
        <p>That address is not part of PulseWatch.</p>
        <Link className="button" to="/">
          Back home
        </Link>
      </div>
    </section>
  );
}
