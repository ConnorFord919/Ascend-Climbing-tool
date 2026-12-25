import ClimbHistory from "../components/climbs/ClimbHistory";
import ProjectSkeleton from "../components/climbs/ProjectSkeleton";
import PageLoader from "../components/PageLoader";

function ProjectPage() {
  return (
    <ClimbHistory
      backTo="/projects"
      backLabel="All projects"
      loader={
        <PageLoader label="Loading the project…">
          <ProjectSkeleton />
        </PageLoader>
      }
      canEdit
    />
  );
}

export default ProjectPage;
