import { useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you were looking for does not exist."
        action={<Button onClick={() => navigate('/')}>Back to dashboard</Button>}
      />
    </div>
  );
}
