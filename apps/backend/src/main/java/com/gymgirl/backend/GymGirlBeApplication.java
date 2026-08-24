package com.gymgirl.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

import lombok.extern.slf4j.Slf4j;
import org.springframework.core.env.Environment;

@Slf4j
@SpringBootApplication
@ConfigurationPropertiesScan
public class GymGirlBeApplication {

    public static void main(String[] args) {
        Environment env = SpringApplication.run(GymGirlBeApplication.class, args).getEnvironment();
        String port = env.getProperty("server.port", "8080");
        String contextPath = env.getProperty("server.servlet.context-path", "");
        
        log.info("\n----------------------------------------------------------\n\t" +
                "Application is running! \n\t" +
                "Swagger UI: \thttp://localhost:{}{}/swagger-ui/index.html\n" +
                "----------------------------------------------------------", 
                port, contextPath);
    }
}
