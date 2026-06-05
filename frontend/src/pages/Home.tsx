import { Shield, TrendingUp, Users, AlertCircle, BarChart3, Target, ShieldCheck } from 'lucide-react';

interface HomeProps {
  onNavigate: (page: string) => void;
}

export function Home({ onNavigate }: HomeProps) {
  const features = [
    {
      icon: TrendingUp,
      title: 'Predictive Analytics',
      description: 'Advanced machine learning algorithms analyze student data to predict dropout risks early.',
    },
    {
      icon: AlertCircle,
      title: 'Early Warning System',
      description: 'Get instant alerts for students showing signs of academic struggle or disengagement.',
    },
    {
      icon: BarChart3,
      title: 'Visual Reports',
      description: 'Comprehensive dashboards with charts and graphs for easy data interpretation.',
    },
    {
      icon: Users,
      title: 'Student Tracking',
      description: 'Monitor individual student performance, attendance, and engagement metrics.',
    },
    {
      icon: Target,
      title: 'Risk Assessment',
      description: 'Categorize students by risk level to prioritize intervention efforts effectively.',
    },
    {
      icon: Shield,
      title: 'Secure Access',
      description: 'Role-based access control ensures data privacy and system security.',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-[#141b28] to-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-slate-100 mb-4">
            Welcome to EduGuard
          </h1>
          <p className="text-xl text-slate-400 mb-8 max-w-3xl mx-auto">
            An intelligent student dropout prediction system that helps educational institutions identify at-risk students early and take proactive measures to improve retention rates.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap justify-center items-stretch sm:items-center gap-3 max-w-2xl mx-auto">
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-8 py-3 bg-teal-500 text-white font-semibold rounded-lg hover:bg-teal-400 transition-colors shadow-lg hover:shadow-xl"
            >
              Get started — Register
            </button>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-8 py-3 bg-edu-surface text-teal-300 font-semibold rounded-lg hover:bg-slate-800 transition-colors border-2 border-teal-500"
            >
              Student login
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin-login')}
              className="px-8 py-3 bg-edu-surface text-slate-200 font-semibold rounded-lg hover:bg-slate-800/90 transition-colors border-2 border-slate-600 inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="h-5 w-5 text-teal-400" />
              Admin login
            </button>
          </div>
          <p className="text-sm text-slate-500 mt-4 max-w-xl mx-auto">
            Students use <strong>Student login</strong>. Administrators use the separate <strong>Admin login</strong> portal.
          </p>
        </div>

        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-100 text-center mb-12">
            Key Features
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-edu-surface p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border border-slate-800"
              >
                <div className="flex items-center space-x-4 mb-4">
                  <div className="bg-teal-950/35 p-3 rounded-lg">
                    <feature.icon className="h-6 w-6 text-teal-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-100">{feature.title}</h3>
                </div>
                <p className="text-slate-400 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-teal-500 rounded-2xl p-12 text-center text-white shadow-xl">
          <h2 className="text-3xl font-bold mb-4">
            How EduGuard Works
          </h2>
          <p className="text-lg mb-8 text-slate-300 max-w-3xl mx-auto leading-relaxed">
            EduGuard collects and analyzes multiple data points including academic performance, attendance records, assignment completion rates, and engagement metrics. Using advanced algorithms, it calculates dropout risk scores and categorizes students into low, medium, and high-risk groups. Faculty and administrators receive real-time insights through an intuitive dashboard, enabling timely interventions to support struggling students.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-12">
            <div className="bg-edu-surface/10 backdrop-blur-sm p-6 rounded-lg">
              <div className="text-4xl font-bold mb-2">1</div>
              <h3 className="font-semibold mb-2">Data Collection</h3>
              <p className="text-sm text-slate-300">Gather student academic and behavioral data</p>
            </div>
            <div className="bg-edu-surface/10 backdrop-blur-sm p-6 rounded-lg">
              <div className="text-4xl font-bold mb-2">2</div>
              <h3 className="font-semibold mb-2">Risk Analysis</h3>
              <p className="text-sm text-slate-300">Analyze patterns and predict dropout risks</p>
            </div>
            <div className="bg-edu-surface/10 backdrop-blur-sm p-6 rounded-lg">
              <div className="text-4xl font-bold mb-2">3</div>
              <h3 className="font-semibold mb-2">Intervention</h3>
              <p className="text-sm text-slate-300">Take action to support at-risk students</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
