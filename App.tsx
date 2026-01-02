import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Course, CourseRequest, Lesson } from './types';
import { generateCoursePlan } from './services/gemini';
import CourseForm from './components/CourseForm';
import CourseSidebar from './components/CourseSidebar';
import LessonView from './components/LessonView';
import PDFTemplate from './components/PDFTemplate';
import { Download, ArrowLeft, Menu, X, FileText, BrainCircuit, Loader2 } from 'lucide-react';

const App: React.FC = () => {
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleCreateCourse = async (request: CourseRequest) => {
    setLoading(true);
    try {
      const generatedCourse = await generateCoursePlan(request);
      setCourse(generatedCourse);
      // Select first lesson by default if available
      if (generatedCourse.modules.length > 0 && generatedCourse.modules[0].lessons.length > 0) {
        setActiveLessonId(generatedCourse.modules[0].lessons[0].id);
      }
    } catch (error) {
      alert("Error al generar el curso. Si el PDF es muy grande, intenta con uno más pequeño o verifica tu API Key.");
    } finally {
      setLoading(false);
    }
  };

  const updateLessonContent = (updatedLesson: Lesson) => {
    if (!course) return;

    const newModules = course.modules.map(mod => ({
      ...mod,
      lessons: mod.lessons.map(les => 
        les.id === updatedLesson.id ? updatedLesson : les
      )
    }));

    setCourse({ ...course, modules: newModules });
  };

  const handleSelectLesson = (lesson: Lesson) => {
    setActiveLessonId(lesson.id);
    setSidebarOpen(false); // Close mobile sidebar on selection
  };

  const getActiveLesson = (): Lesson | null => {
    if (!course || !activeLessonId) return null;
    for (const mod of course.modules) {
      const found = mod.lessons.find(l => l.id === activeLessonId);
      if (found) return found;
    }
    return null;
  };

  const handleExportJSON = () => {
    if (!course) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(course, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${course.title.replace(/\s+/g, '_')}_curso.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleExportPDF = async () => {
    if (!course) return;
    // @ts-ignore
    if (!window.html2pdf) {
        alert("La librería PDF aún no se ha cargado. Por favor, espera unos segundos.");
        return;
    }

    setIsExporting(true);

    // Create container strictly for the PDF generation
    const container = document.createElement('div');
    
    // CRITICAL FIX: 
    // Do not use left: -9999px. Browser optimization might skip rendering it.
    // Instead, place it fixed on top but behind everything (negative z-index).
    container.style.position = 'fixed';
    container.style.top = '0';
    container.style.left = '0';
    container.style.width = '800px'; // Match the .pdf-container CSS width
    container.style.zIndex = '-9999'; // Hide behind the app
    container.style.backgroundColor = 'white'; // Ensure background is not transparent
    container.style.overflow = 'hidden'; // Prevent scrollbars affecting capture
    
    document.body.appendChild(container);

    try {
        // Render the React component
        const root = createRoot(container);
        root.render(<PDFTemplate course={course} />);

        // Wait for React to mount, Tailwind to apply, and Fonts/Icons to load.
        // 2000ms is safer for MathJax and external fonts.
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Configure html2pdf
        const opt = {
            margin: [0.5, 0.5, 0.5, 0.5], 
            filename: `${course.title.replace(/\s+/g, '_')}_Completo.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { 
                scale: 2, 
                useCORS: true, // Critical for loading images/fonts from CDN
                logging: false,
                letterRendering: true,
                windowWidth: 800, // Hint to html2canvas about viewport size
                scrollY: 0 // Reset scroll for the capture
            },
            jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
            pagebreak: { mode: ['css', 'legacy'] }
        };

        // Generate
        // @ts-ignore
        await window.html2pdf().set(opt).from(container).save();

        // Cleanup React root
        root.unmount();
    } catch (error) {
        console.error("Export Failed", error);
        alert("Hubo un error al generar el PDF.");
    } finally {
        // Remove container from DOM
        if (document.body.contains(container)) {
            document.body.removeChild(container);
        }
        setIsExporting(false);
    }
  };

  if (!course) {
    return (
      // FIX SCROLL: Use h-full (fills body) and overflow-y-auto here to enable main page scrolling
      <div className="h-full bg-slate-50 flex flex-col relative overflow-y-auto">
        {/* FIX BACKGROUND: Use fixed so they don't scroll with content */}
        <div className="fixed top-0 left-0 w-full h-96 bg-gradient-to-b from-blue-50 to-slate-50 -z-10"></div>
        <div className="fixed top-0 right-0 w-1/3 h-96 bg-gradient-to-bl from-blue-100/40 to-transparent rounded-bl-full -z-10"></div>
        
        <header className="p-4 md:p-6 flex justify-between items-center max-w-7xl mx-auto w-full shrink-0">
            <div className="font-bold text-lg md:text-xl text-slate-800 flex items-center gap-2">
                <BrainCircuit className="text-blue-600" /> TUOTI Learning
            </div>
            <a href="#" className="text-sm font-semibold text-slate-500 hover:text-blue-600 transition-colors">v2.1</a>
        </header>

        {/* FIX MAIN: Remove overflow-y-auto from here. Let parent handle scroll. */}
        <main className="flex-1 flex items-center justify-center px-4 py-8 w-full">
          <CourseForm onSubmit={handleCreateCourse} isLoading={loading} />
        </main>
        
        <footer className="p-6 text-center text-slate-400 text-xs md:text-sm shrink-0">
            Powered by Google Gemini 2.5 • TUOTI Intelligent Education
        </footer>
      </div>
    );
  }

  const activeLesson = getActiveLesson();

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden">
      {/* Top Navigation Bar */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 shrink-0 z-20 shadow-sm relative">
        <div className="flex items-center gap-3 md:gap-4">
            {/* Mobile Menu Button */}
            <button 
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="md:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-md"
            >
                {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            <button 
                onClick={() => {
                    if(confirm("¿Estás seguro? El progreso actual se perderá si no exportas.")) {
                        setCourse(null);
                    }
                }}
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors hidden md:block"
                title="Volver al Inicio"
            >
                <ArrowLeft size={20} />
            </button>
             {/* Mobile Back Button (smaller) */}
             <button 
                onClick={() => {
                    if(confirm("¿Estás seguro?")) {
                        setCourse(null);
                    }
                }}
                className="p-1 text-slate-500 hover:bg-slate-100 rounded-full transition-colors md:hidden"
            >
                <ArrowLeft size={20} />
            </button>

            <div className="flex items-center gap-2">
                 <div className="bg-blue-600 text-white p-1.5 rounded-md hidden md:block">
                    <BrainCircuit size={18} />
                 </div>
                 <span className="font-bold text-slate-700 text-sm md:text-base truncate max-w-[150px] md:max-w-none">
                    {course.title}
                 </span>
            </div>
        </div>
        
        <div className="flex items-center gap-2">
            <button
                onClick={handleExportPDF}
                disabled={isExporting}
                className={`flex items-center gap-2 px-3 py-1.5 text-xs md:text-sm font-medium border rounded-md transition-colors whitespace-nowrap
                    ${isExporting 
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-wait' 
                        : 'text-slate-600 border-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                    }`}
                title="Descargar Curso Completo en PDF"
            >
                {isExporting ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                <span className="hidden sm:inline">{isExporting ? 'Generando...' : 'PDF Completo'}</span>
            </button>
            <button
                onClick={handleExportJSON}
                className="flex items-center gap-2 px-3 py-1.5 text-xs md:text-sm font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 hover:text-blue-600 transition-colors whitespace-nowrap"
                title="Exportar Curso JSON"
            >
                <Download size={16} />
                <span className="hidden sm:inline">JSON</span>
            </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Mobile Sidebar Overlay */}
        {sidebarOpen && (
            <div 
                className="fixed inset-0 bg-black/50 z-20 md:hidden"
                onClick={() => setSidebarOpen(false)}
            />
        )}

        {/* Sidebar - Responsive Drawer */}
        <aside 
            className={`
                absolute md:static top-0 left-0 h-full w-80 bg-white border-r border-slate-200 z-30
                transform transition-transform duration-300 ease-in-out shrink-0
                ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
            `}
        >
          <div className="h-full w-full flex flex-col">
            {/* Mobile Sidebar Header */}
            <div className="md:hidden flex items-center justify-between p-4 border-b border-slate-200">
                <span className="font-bold text-slate-700">Temario del Curso</span>
                <button onClick={() => setSidebarOpen(false)} className="text-slate-500">
                    <X size={20} />
                </button>
            </div>
            
            <CourseSidebar 
                course={course} 
                activeLessonId={activeLessonId} 
                onSelectLesson={handleSelectLesson} 
            />
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 h-full min-w-0 relative w-full">
          {activeLesson ? (
            <LessonView 
                course={course} 
                lesson={activeLesson} 
                onUpdateLesson={updateLessonContent} 
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                <p>Selecciona una lección del menú para comenzar.</p>
                <button 
                    onClick={() => setSidebarOpen(true)}
                    className="mt-4 px-4 py-2 bg-blue-100 text-blue-700 rounded-md md:hidden font-medium"
                >
                    Ver Temario
                </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default App;