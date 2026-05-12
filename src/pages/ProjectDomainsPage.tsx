import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { CustomDomainManager } from "@/components/custom-domain/CustomDomainManager";

export default function ProjectDomainsPage() {
  const { projectId } = useParams<{ projectId: string }>();

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <Link to={`/build/${projectId}`}>
            <Button variant="ghost" size="icon"><ArrowRight className="w-5 h-5" /></Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">الدومينات المخصصة</h1>
            <p className="text-sm text-muted-foreground mt-1">اربط دومينك الخاص بهذا المشروع</p>
          </div>
        </div>

        {projectId && <CustomDomainManager projectId={projectId} />}
      </div>
    </div>
  );
}
