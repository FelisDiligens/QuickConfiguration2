import ResourceTable from "./ResourceTable";
import ToolRow from "./ToolRow";
import { useMappedResources } from "./useMappedResources";

export default function ResourceListTab() {
  const { mappedResources, setMappedResources } = useMappedResources();
  return (
    <>
      <ToolRow />
      <ResourceTable
        resources={mappedResources}
        setResources={setMappedResources}
      />
    </>
  );
}
